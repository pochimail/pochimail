import { randomBytes, timingSafeEqual } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { createServer, type Socket } from "node:net";
import { join } from "node:path";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { causeName } from "#shared/cause-name.ts";
import { CLI_FILE, CLI_SOCKET_FILE, cliHelloSchema } from "#shared/cli-socket.ts";
import { MAX_MESSAGE_CHARS } from "#shared/ipc/protocol.ts";
import { type Handlers, serveRpc } from "#shared/ipc/server.ts";
import { fromSocket } from "#shared/ipc/socket-transport.ts";

const HELLO_MAX_CHARS = 500;
const HELLO_TIMEOUT_MS = 5_000;
export const MAX_CONNECTIONS = 8;
export const IDLE_MS = 5 * 60_000;

const sameToken = (given: string, expected: Buffer): boolean => {
  const bytes = Buffer.from(given);
  return bytes.length === expected.length && timingSafeEqual(bytes, expected);
};

/** A scan the person started would stop with the app. */
const isScanning = async ({ procedures }: Handlers): Promise<boolean> => {
  const accounts = (await procedures["accounts.list"]?.(undefined)) ?? [];
  const accountIds = accounts.map((account) => account.id);
  const scans = (await procedures["scan.status"]?.({ accountIds })) ?? [];
  return scans.some((scan) => scan.status === "running" && scan.waiting !== true);
};

export type CliServer = { readonly close: () => void };

/** A second entry into the worker, for this computer only: token, then the screens' requests. */
export const openCliServer = async (options: {
  directory: string;
  version: string;
  handlers: Promise<Handlers>;
  logger: Logger;
  timer: Timer;
  /** Called after `IDLE_MS` with no client and no running scan, and again after each next one. */
  onIdle: () => void;
}): Promise<CliServer> => {
  const { directory, version, handlers, logger, timer, onIdle } = options;
  const windows = process.platform === "win32";
  const token = randomBytes(32).toString("base64url");
  const expected = Buffer.from(token);
  const file = join(directory, CLI_FILE);
  const path = windows
    ? `\\\\.\\pipe\\pochimail-${randomBytes(16).toString("hex")}`
    : join(directory, CLI_SOCKET_FILE);
  const sockets = new Set<Socket>();

  const clients = new Set<Socket>();
  let cancelIdle = (): void => undefined;
  const awaitIdle = (): void => {
    cancelIdle();
    cancelIdle = timer.set(() => {
      void handlers
        .then(isScanning)
        .then((scanning) => {
          if (clients.size > 0) return;
          if (!scanning) onIdle();
          awaitIdle();
        })
        .catch((cause: unknown) => {
          logger.error(`idle check failed (${causeName(cause)})`);
          if (clients.size === 0) awaitIdle();
        });
    }, IDLE_MS);
  };

  const accept = (socket: Socket): void => {
    sockets.add(socket);
    let authenticated = false;
    let stop: (() => void) | undefined;
    const transport = fromSocket(socket, () =>
      authenticated ? MAX_MESSAGE_CHARS : HELLO_MAX_CHARS,
    );
    const deadline = setTimeout(() => socket.destroy(), HELLO_TIMEOUT_MS);
    transport.onClose(() => {
      clearTimeout(deadline);
      sockets.delete(socket);
      stop?.();
      if (clients.delete(socket) && clients.size === 0) awaitIdle();
    });
    transport.onMessage((message) => {
      const hello = cliHelloSchema.safeParse(message);
      if (
        !hello.success ||
        hello.data.version !== version ||
        !sameToken(hello.data.token, expected)
      ) {
        logger.warn("command line connection refused");
        socket.destroy();
        return;
      }
      authenticated = true;
      clients.add(socket);
      cancelIdle();
      clearTimeout(deadline);
      // Requests may arrive with the hello: hold them until the handlers are ready.
      const held: unknown[] = [];
      transport.onMessage((request) => held.push(request));
      void handlers.then((ready) => {
        if (socket.destroyed) return;
        stop = serveRpc(
          {
            ...transport,
            onClose: () => undefined,
            onMessage: (handler) => {
              transport.onMessage(handler);
              for (const request of held.splice(0)) handler(request);
            },
          },
          logger,
          ready,
        );
      });
    });
  };

  const server = createServer(accept);
  // A crash leaves the socket file behind, and only one app runs on a profile.
  rmSync(file, { force: true });
  if (!windows) rmSync(path, { force: true });
  server.maxConnections = MAX_CONNECTIONS;
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    // `listen` creates the socket file at once: the mask leaves no moment when others can open it.
    // It is process-wide, so it keeps the owner's bits: a folder made meanwhile must stay usable.
    const mask = process.umask(0o077);
    try {
      server.listen(path, resolve);
    } finally {
      process.umask(mask);
    }
  });
  writeFileSync(file, JSON.stringify({ path, token, version }), { mode: 0o600, flag: "wx" });

  awaitIdle();

  return {
    close: () => {
      clients.clear();
      cancelIdle();
      server.close();
      for (const socket of sockets) socket.destroy();
      rmSync(file, { force: true });
    },
  };
};
