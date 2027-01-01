// Guards: another program on this computer reaching the app without the token, or a crashed or
// stopped app leaving the command line unable to connect.
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLI_FILE, CLI_SOCKET_FILE, cliEndpointSchema } from "#shared/cli-socket.ts";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { fromSocket } from "#shared/ipc/socket-transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { type CliServer, IDLE_MS, MAX_CONNECTIONS, openCliServer } from "./cli-server.ts";

const handlers: Handlers = {
  procedures: { "mailbox.unclassified": () => 7, "models.retry": () => undefined },
  subscriptions: {
    "app.events": (_input, emit) => {
      emit({ type: "ActionApplied", actionId: "a" });
      return undefined;
    },
  },
};

let directory: string;
let server: CliServer | undefined;
let idle: number;
let armed: (() => void) | undefined;
const timer = {
  set: (fn: () => void, ms: number) => {
    expect(ms).toBe(IDLE_MS);
    armed = fn;
    return () => {
      if (armed === fn) armed = undefined;
    };
  },
};
const elapse = async (): Promise<void> => {
  const due = armed;
  armed = undefined;
  due?.();
  await new Promise((resolve) => setTimeout(resolve, 10));
};

const open = async (ready: Promise<Handlers> = Promise.resolve(handlers)): Promise<void> => {
  server = await openCliServer({
    directory,
    version: "1.2.0",
    handlers: ready,
    logger: silentLogger,
    timer,
    onIdle: () => idle++,
  });
};
const endpoint = () =>
  cliEndpointSchema.parse(JSON.parse(readFileSync(join(directory, CLI_FILE), "utf8")));
const dial = (hello: unknown) => {
  const socket = connect(endpoint().path);
  const closed = new Promise<void>((resolve) => socket.once("close", () => resolve()));
  const transport = fromSocket(socket, () => 1_000_000);
  if (hello !== undefined) transport.post(hello);
  return { socket, closed, client: createRpcClient(transport) };
};

beforeEach(() => {
  idle = 0;
  armed = undefined;
  directory = mkdtempSync(join(tmpdir(), "pm-"));
});
afterEach(() => {
  server?.close();
  server = undefined;
  rmSync(directory, { recursive: true, force: true });
});

describe("command line socket", () => {
  it("answers calls and events to a client holding the token", async () => {
    await open();
    const { token, version } = endpoint();
    const { client, socket } = dial({ token, version });
    await expect(client.call("mailbox.unclassified", { accountIds: [] })).resolves.toBe(7);
    await expect(client.call("models.retry")).resolves.toBeUndefined();
    const event = await new Promise((resolve) =>
      client.subscribe("app.events", undefined, resolve),
    );
    expect(event).toEqual({ type: "ActionApplied", actionId: "a" });
    socket.destroy();
  });

  it.each([
    ["a wrong token", () => ({ token: "x".repeat(43), version: "1.2.0" })],
    ["no token", () => ({ version: "1.2.0" })],
    ["another version", () => ({ token: endpoint().token, version: "1.1.0" })],
    [
      "a request first",
      () => ({ kind: "call", id: 0, procedure: "mailbox.unclassified", input: { accountIds: [] } }),
    ],
    ["an oversized hello", () => ({ ...endpoint(), padding: "x".repeat(600) })],
  ])("closes a connection that sends %s, without answering", async (_label, hello) => {
    await open();
    const { client, closed } = dial(hello());
    const answer = client.call("mailbox.unclassified", { accountIds: [] });
    await expect(answer).rejects.toMatchObject({ code: "CLOSED" });
    await closed;
  });

  it("answers requests sent with the hello, before the handlers are ready", async () => {
    let release: (ready: Handlers) => void = () => undefined;
    await open(new Promise((resolve) => (release = resolve)));
    const { token, version } = endpoint();
    const { client, socket } = dial(undefined);
    socket.cork();
    socket.write(`${JSON.stringify({ token, version })}\n`);
    const answer = client.call("mailbox.unclassified", { accountIds: [] });
    socket.uncork();
    await new Promise((resolve) => setTimeout(resolve, 20));
    release(handlers);
    await expect(answer).resolves.toBe(7);
    socket.destroy();
  });

  it.each([
    ["a message over the limit", `${JSON.stringify("x".repeat(1_000_001))}\n`],
    ["an unfinished line over the limit", "x".repeat(1_000_002)],
    ["a line that is not JSON", "nope\n"],
  ])("closes an accepted connection that sends %s", async (_label, sent) => {
    await open();
    const { token, version } = endpoint();
    const { client, socket, closed } = dial({ token, version });
    await client.call("models.retry");
    socket.write(sent);
    await closed;
  });

  it(`holds at most ${MAX_CONNECTIONS} connections at once`, async () => {
    await open();
    const { token, version } = endpoint();
    const held = Array.from({ length: MAX_CONNECTIONS }, () => dial({ token, version }));
    for (const { client } of held) await client.call("models.retry");
    const extra = dial({ token, version });
    await expect(extra.client.call("models.retry")).rejects.toMatchObject({ code: "CLOSED" });
    for (const { socket } of held) socket.destroy();
  });

  // The screens' contract is the whole surface: main's ports (secrets, browser) are not on it.
  it.each(["secrets.get", "protection", "open-browser", "constructor", "__proto__"])(
    "knows no procedure named %s",
    async (procedure) => {
      await open();
      const { token, version } = endpoint();
      const socket = connect(endpoint().path);
      const transport = fromSocket(socket, () => 1_000_000);
      const reply = new Promise((resolve) => transport.onMessage(resolve));
      transport.post({ token, version });
      transport.post({ kind: "call", id: 1, procedure, input: {} });
      await expect(reply).resolves.toMatchObject({ error: { code: "UNKNOWN_PROCEDURE" } });
      socket.destroy();
    },
  );

  // Guards: a hidden app that never quits, or quits under a connected client.
  it("reports idle after a wait with no client, again after each next one", async () => {
    await open();
    await elapse();
    await elapse();
    expect(idle).toBe(2);
    const { token, version } = endpoint();
    const { client, socket, closed } = dial({ token, version });
    await client.call("models.retry");
    expect(armed).toBeUndefined();
    socket.destroy();
    await closed;
    await new Promise((resolve) => setTimeout(resolve, 10));
    await elapse();
    expect(idle).toBe(3);
  });

  // Guards: a scan the person started stopping because the terminal was closed.
  it.each([
    ["a scan is running", { status: "running" as const }, 0],
    ["a scan is paused", { status: "paused" as const }, 1],
    ["a scan only waits", { status: "running" as const, waiting: true as const }, 1],
  ])("reports idle or not when %s", async (_label, scan, reports) => {
    const account = { id: "acc-1", provider: "gmail" as const, displayName: "one" };
    await open(
      Promise.resolve({
        ...handlers,
        procedures: {
          "accounts.list": () => [account],
          "scan.status": () => [{ accountId: "acc-1", jobId: "job-1", processed: 0, ...scan }],
        },
      }),
    );
    await elapse();
    expect(idle).toBe(reports);
    expect(armed).toBeDefined();
  });

  // Guards: a hidden app that never quits because one check failed.
  it("checks again after a check that failed", async () => {
    const accounts = vi
      .fn(() => [])
      .mockImplementationOnce(() => {
        throw new Error("busy");
      });
    await open(
      Promise.resolve({
        ...handlers,
        procedures: { "accounts.list": accounts, "scan.status": () => [] },
      }),
    );
    await elapse();
    expect(idle).toBe(0);
    await elapse();
    expect(idle).toBe(1);
  });

  it("gives a new token at every start and replaces what a crash left", async () => {
    writeFileSync(join(directory, CLI_FILE), "left over");
    if (process.platform !== "win32") writeFileSync(join(directory, CLI_SOCKET_FILE), "");
    await open();
    const first = endpoint().token;
    server?.close();
    expect(existsSync(join(directory, CLI_FILE))).toBe(false);
    await open();
    expect(endpoint().token).not.toBe(first);
  });

  it.skipIf(process.platform === "win32")("keeps the socket and token to their owner", async () => {
    const mask = process.umask(0);
    try {
      const set = vi.spyOn(process, "umask");
      await open();
      for (const name of [CLI_FILE, CLI_SOCKET_FILE])
        expect(statSync(join(directory, name)).mode & 0o077).toBe(0);
      // The mask reaches every thread: taking an owner bit would break a folder made meanwhile.
      for (const [value] of set.mock.calls) expect(Number(value) & 0o700).toBe(0);
      set.mockRestore();
    } finally {
      process.umask(mask);
    }
  });

  it.runIf(process.platform === "win32")("names the Windows pipe at random", async () => {
    await open();
    const first = endpoint().path;
    server?.close();
    await open();
    expect(endpoint().path).not.toBe(first);
  });
});
