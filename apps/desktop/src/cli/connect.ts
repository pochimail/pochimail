import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { CLI_FILE, type CliEndpoint, cliEndpointSchema } from "#shared/cli-socket.ts";
import { createRpcClient, type RpcClient } from "#shared/ipc/client.ts";
import { fromSocket } from "#shared/ipc/socket-transport.ts";

const ANSWER_MS = 30_000;
const RETRY_MS = 200;

export type Connection = { readonly client: RpcClient; readonly close: () => void };
export type ConnectError = "no-desktop-session" | "not-answering";

const readEndpoint = (profile: string): CliEndpoint | undefined => {
  try {
    const raw: unknown = JSON.parse(readFileSync(join(profile, CLI_FILE), "utf8"));
    return cliEndpointSchema.safeParse(raw).data;
  } catch {
    // No file, or half written: the app is not ready.
    return undefined;
  }
};

const reach = async (profile: string, version: string): Promise<Connection | undefined> => {
  const endpoint = readEndpoint(profile);
  if (endpoint === undefined) return undefined;
  const socket = connect(endpoint.path);
  const transport = fromSocket(socket, () => Number.POSITIVE_INFINITY);
  const client = createRpcClient(transport, { timeoutMs: ANSWER_MS });
  transport.post({ token: endpoint.token, version });
  try {
    await client.call("app.state");
    return { client, close: () => socket.destroy() };
  } catch {
    // A dead app's file, a refusal, or no answer: the caller starts the app and tries again.
    socket.destroy();
    return undefined;
  }
};

/** Starting over SSH or with no display can wait on a keychain prompt nobody sees (ADR 0028). */
export const hasDesktopSession = (
  env: Readonly<Record<string, string | undefined>>,
  platform: NodeJS.Platform,
): boolean =>
  !env.SSH_CONNECTION && (platform !== "linux" || Boolean(env.DISPLAY || env.WAYLAND_DISPLAY));

export const startHidden = (
  execPath: string,
  appArgs: readonly string[],
  platform: NodeJS.Platform,
): void => {
  const args = [...appArgs, "--background"];
  if (platform !== "win32") {
    spawn(execPath, args, { detached: true, stdio: "ignore" }).unref();
    return;
  }
  // A child of this process would keep a script that captures our output waiting until it quits.
  const quote = (value: string): string => value.replaceAll("'", "''");
  spawnSync("powershell.exe", [
    "-NoProfile",
    "-Command",
    `Start-Process -FilePath '${quote(execPath)}' -ArgumentList ${args.map((arg) => `'"${quote(arg)}"'`).join(",")}`,
  ]);
};

export const connectToApp = async (options: {
  profile: string;
  version: string;
  canStart: boolean;
  start: () => void;
  timeoutMs?: number;
}): Promise<Result<Connection, ConnectError>> => {
  const { profile, version, canStart, start, timeoutMs = ANSWER_MS } = options;
  const running = await reach(profile, version);
  if (running !== undefined) return ok(running);
  if (!canStart) return err("no-desktop-session");
  start();
  for (const deadline = Date.now() + timeoutMs; Date.now() < deadline; ) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    const started = await reach(profile, version);
    if (started !== undefined) return ok(started);
  }
  return err("not-answering");
};
