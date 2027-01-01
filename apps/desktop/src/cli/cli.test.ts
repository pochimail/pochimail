// Guards: the terminal not reaching a closed or running app, starting it where nobody can answer a
// prompt, or a command doing something other than what its name says.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLI_FILE } from "#shared/cli-socket.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { type CliServer, openCliServer } from "#worker/cli-server.ts";
import { connectToApp, hasDesktopSession } from "./connect.ts";
import { runCli } from "./run.ts";

let profile: string;
let server: CliServer | undefined;
const calls: string[] = [];
let scanStatus: "running" | "paused";

const handlers: Handlers = {
  procedures: {
    "app.state": () => ({ status: "ready", hasConnectedAccount: true, needsReauth: [] }),
    "accounts.list": () => [{ id: "acc-1", provider: "gmail", displayName: "one" }],
    "scan.status": () => [{ accountId: "acc-1", jobId: "job-1", status: scanStatus, processed: 3 }],
    "sync.status": () => [],
    "sync.now": () => ({ results: [] }),
    "scan.start": ({ accountId }) => {
      calls.push(`start ${accountId}`);
      return { jobId: "job-1" };
    },
    "scan.pause": ({ jobId }) => void calls.push(`pause ${jobId}`),
    "scan.resume": ({ jobId }) => void calls.push(`resume ${jobId}`),
  },
  subscriptions: {},
};

const openApp = async (): Promise<void> => {
  server = await openCliServer({
    directory: profile,
    version: "1.2.0",
    handlers: Promise.resolve(handlers),
    logger: silentLogger,
    timer: { set: () => () => undefined },
    onIdle: () => undefined,
  });
};
const connect = (options: { canStart?: boolean; version?: string; start?: () => void } = {}) =>
  connectToApp({
    profile,
    version: "1.2.0",
    canStart: true,
    start: () => undefined,
    timeoutMs: 1_000,
    ...options,
  });
const run = async (command: string) => {
  const out = vi.fn();
  const fail = vi.fn();
  const code = await runCli(command.split(" "), { connect: () => connect(), out, fail });
  return { code, out, fail };
};

beforeEach(() => {
  profile = mkdtempSync(join(tmpdir(), "pm-"));
  calls.length = 0;
  scanStatus = "running";
});
afterEach(() => {
  server?.close();
  server = undefined;
  rmSync(profile, { recursive: true, force: true });
});

describe("reaching the app", () => {
  it("uses a running app without starting anything", async () => {
    await openApp();
    const start = vi.fn();
    const connection = await connect({ start });
    expect(connection.ok).toBe(true);
    expect(start).not.toHaveBeenCalled();
    if (connection.ok) connection.value.close();
  });

  it("starts a closed app, past a file a crash left, and waits for it", async () => {
    writeFileSync(
      join(profile, CLI_FILE),
      JSON.stringify({ path: join(profile, "gone.sock"), token: "old", version: "1.2.0" }),
    );
    const connection = await connect({ start: () => void openApp() });
    expect(connection.ok).toBe(true);
    if (connection.ok) connection.value.close();
  });

  it("starts nothing without a desktop session", async () => {
    const start = vi.fn();
    expect(await connect({ canStart: false, start })).toMatchObject({
      ok: false,
      error: "no-desktop-session",
    });
    expect(start).not.toHaveBeenCalled();
  });

  it("gives up on an app of another version", async () => {
    await openApp();
    expect(await connect({ version: "1.3.0" })).toMatchObject({
      ok: false,
      error: "not-answering",
    });
  });

  it.each([
    [{}, "darwin", true],
    [{ SSH_CONNECTION: "a b c d" }, "darwin", false],
    [{}, "linux", false],
    [{ DISPLAY: ":0" }, "linux", true],
    [{ WAYLAND_DISPLAY: "wayland-0" }, "linux", true],
  ] as const)("sees a desktop session in %j on %s: %s", (env, platform, expected) => {
    expect(hasDesktopSession(env, platform)).toBe(expected);
  });
});

describe("commands", () => {
  it("prints the state of the app and its accounts as JSON", async () => {
    await openApp();
    const { code, out } = await run("status");
    expect(code).toBe(0);
    expect(JSON.parse(out.mock.calls[0]?.[0])).toMatchObject({
      app: { status: "ready" },
      accounts: [{ id: "acc-1" }],
      scans: [{ jobId: "job-1" }],
      sync: [],
    });
  });

  it.each([
    ["check", "running", []],
    ["scan start", "running", ["start acc-1"]],
    ["scan pause", "running", ["pause job-1"]],
    ["scan pause", "paused", []],
    ["scan resume", "paused", ["resume job-1"]],
    ["scan resume", "running", []],
  ] as const)("%s with a %s scan does %j", async (command, status, expected) => {
    scanStatus = status;
    await openApp();
    expect((await run(command)).code).toBe(0);
    expect(calls).toEqual(expected);
  });

  it("answers an unknown command with the usage, without reaching the app", async () => {
    const connectSpy = vi.fn();
    const fail = vi.fn();
    expect(await runCli(["erase"], { connect: connectSpy, out: vi.fn(), fail })).toBe(2);
    expect(fail.mock.calls[0]?.[0]).toContain("status");
    expect(connectSpy).not.toHaveBeenCalled();
  });

  it("fails with a sentence, not a stack, when the app refuses", async () => {
    await openApp();
    server?.close();
    const { code, fail } = await run("status");
    expect(code).toBe(1);
    expect(fail).toHaveBeenCalledOnce();
  });
});
