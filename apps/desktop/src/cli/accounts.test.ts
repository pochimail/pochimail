// Guards: an account connected or removed without a yes, a password shown back, or a sign-in the
// terminal cannot cancel.
import { PassThrough } from "node:stream";
import { ok } from "@pochimail/kernel/result";
import { describe, expect, it, vi } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import { type Handlers, serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createAsk, terminalInput } from "./prompt.ts";
import { runCli } from "./run.ts";

const SECRET = "app-password-0000";
const ADDRESS = "someone@example.test";
const SERVER = { host: "mail.example.test", port: 993 };

const calls: [string, unknown][] = [];
const record =
  <T>(name: string, output: T) =>
  (input: unknown): T => {
    calls.push([name, input]);
    return output;
  };

const app = (overrides: Handlers["procedures"] = {}): Handlers => ({
  procedures: {
    "app.state": () => ({
      status: "ready",
      hasConnectedAccount: true,
      needsReauth: [{ accountId: "a", provider: "gmail", reason: "auth-expired" }],
    }),
    "accounts.list": () => [
      { id: "a", provider: "gmail", displayName: ADDRESS },
      { id: "b", provider: "imap", displayName: "other@example.test" },
    ],
    "accounts.providers": () => ({ available: ["gmail", "yahoo", "imap"] }),
    "accounts.passwordPreset": () => ({ provider: null }),
    "accounts.passwordServer": () => ({ provider: null, server: SERVER }),
    "accounts.openPasswordPage": record("page", undefined),
    "accounts.connect": record("connect", { status: "connected" as const, accountId: "c" }),
    "accounts.reconnect": record("reconnect", { status: "password-needed" as const }),
    "accounts.remove": record("remove", { status: "removed" as const, remoteRevoked: false }),
    "accounts.cancelConnect": record("cancel", undefined),
    ...overrides,
  },
  subscriptions: {},
});

const run = async (
  command: string,
  typed: readonly string[] = [],
  options: { handlers?: Handlers; interrupt?: boolean } = {},
) => {
  calls.length = 0;
  const { port1, port2 } = new MessageChannel();
  port1.start();
  port2.start();
  serveRpc(fromDomPort(port2), silentLogger, options.handlers ?? app());
  const answers = [...typed];
  const asked: { question: string; hidden: boolean }[] = [];
  const said: string[] = [];
  const out = vi.fn();
  const fail = vi.fn();
  const code = await runCli(command.split(" "), {
    connect: async () =>
      ok({ client: createRpcClient(fromDomPort(port1)), close: () => port1.close() }),
    out,
    fail,
    person: {
      ask: async (question, how) => {
        asked.push({ question, hidden: how?.hidden === true });
        return answers.shift();
      },
      say: (text) => said.push(text),
      onInterrupt: (stop) => {
        if (options.interrupt) stop();
        return () => undefined;
      },
    },
  });
  const shown = [out, fail].flatMap((each) => each.mock.calls.map(([text]) => String(text)));
  return { code, asked, said, out: shown.join("\n") };
};

describe("pochi accounts", () => {
  it("lists them by number and says which must sign in again", async () => {
    const { out } = await run("accounts");
    expect(out).toBe(
      `1. ${ADDRESS} (Gmail): sign in again with pochi accounts reconnect 1\n2. other@example.test (IMAP)`,
    );
  });

  it.each([
    ["the address typed out", ADDRESS, 0, 1],
    ["something else", "y", 4, 0],
    ["nobody to answer", undefined, 4, 0],
  ])("removes only with %s", async (_label, typed, code, removed) => {
    const done = await run("accounts remove 1", typed === undefined ? [] : [typed]);
    expect(done.code).toBe(code);
    expect(calls.filter(([name]) => name === "remove")).toHaveLength(removed);
  });

  it("says where access stays when the provider could not revoke it", async () => {
    const { out } = await run(`accounts remove ${ADDRESS}`, [ADDRESS]);
    expect(out).toContain("myaccount.google.com/linkedapps");
  });

  it("says to delete the app password of a password account only", async () => {
    const other = "other@example.test";
    expect((await run("accounts remove 2", [other])).out).toContain("delete its app password");
    expect((await run("accounts remove 1", [ADDRESS])).out).not.toContain("app password");
  });

  it("refuses an account nobody connected", async () => {
    expect((await run("accounts remove 9")).code).toBe(2);
  });

  it.each([
    [["y"], 0, [["connect", { provider: "gmail" }]]],
    [[""], 4, []],
    [[], 4, []],
  ])("opens a sign-in page only after a yes: %j", async (typed, code, expected) => {
    expect((await run("accounts add gmail", typed)).code).toBe(code);
    expect(calls).toEqual(expected);
  });

  it("cancels the sign-in in the app on Ctrl-C", async () => {
    const handlers = app({ "accounts.connect": () => ({ status: "cancelled" }) });
    const done = await run("accounts add 1", ["y"], { handlers, interrupt: true });
    expect(done.code).toBe(4);
    expect(calls).toEqual([["cancel", undefined]]);
  });

  it("cancels a sign-in again on Ctrl-C", async () => {
    const handlers = app({ "accounts.reconnect": () => ({ status: "cancelled" }) });
    const done = await run("accounts reconnect 1", ["y"], { handlers, interrupt: true });
    expect(done.code).toBe(4);
    expect(calls).toEqual([["cancel", undefined]]);
  });

  it("stops waiting when the app does not answer the cancel", async () => {
    const handlers = app({
      "accounts.connect": () => new Promise(() => undefined),
      "accounts.cancelConnect": () => {
        throw new Error("busy");
      },
    });
    const done = await run("accounts add gmail", ["y"], { handlers, interrupt: true });
    expect(done.code).toBe(1);
    expect(done.out).toContain("did not answer the cancel");
  });

  it("takes an app password unseen, and never shows it", async () => {
    const done = await run("accounts add yahoo", [ADDRESS, "y", "n", SECRET]);
    expect(done.code).toBe(0);
    expect(done.asked.at(-1)).toEqual({ question: "App password: ", hidden: true });
    expect(done.said.join()).toContain("Create app password");
    expect(calls).toEqual([["connect", { provider: "yahoo", address: ADDRESS, password: SECRET }]]);
    expect(done.out + done.said.join()).not.toContain(SECRET);
  });

  it("asks a server only of an address it does not know", async () => {
    const done = await run("accounts add imap --json", [ADDRESS, SERVER.host, "", "y", SECRET]);
    expect(calls).toEqual([
      ["connect", { provider: "imap", address: ADDRESS, password: SECRET, server: SERVER }],
    ]);
    expect(JSON.parse(done.out)).toEqual({ status: "connected", accountId: "c" });
  });

  it.each([
    ["not an address", ["nobody"]],
    ["not a port", [ADDRESS, SERVER.host, "http"]],
    ["no password", [ADDRESS, SERVER.host, "993", "y", ""]],
  ])("stops on %s", async (_label, typed) => {
    expect((await run("accounts add imap", typed)).code).toBe(2);
    expect(calls).toEqual([]);
  });

  it("takes the password again for an account without a sign-in page", async () => {
    const done = await run("accounts reconnect 2", ["y", SECRET]);
    expect(done.code).toBe(0);
    expect(calls).toEqual([
      ["reconnect", { accountId: "b" }],
      [
        "connect",
        { provider: "imap", address: "other@example.test", password: SECRET, server: SERVER },
      ],
    ]);
  });

  it("gives the reason a sign-in failed, as JSON with --json", async () => {
    const handlers = app({
      "accounts.connect": () => ({ status: "failed", reason: "admin-approval" }),
    });
    const done = await run("accounts add gmail --json", ["y"], { handlers });
    expect(done.code).toBe(1);
    expect(JSON.parse(done.out)).toMatchObject({ error: { code: "failed" } });
  });
});

describe("help", () => {
  it.each(["help", "--help", "help accounts add", "accounts add -h"])(
    "%s explains without reaching the app",
    async (command) => {
      const done = await run(command);
      expect(done.code).toBe(0);
      expect(done.out).toContain("pochi");
      expect(calls).toEqual([]);
    },
  );

  it("gives a usage error as JSON with --json", async () => {
    const done = await run("accounts remove --json");
    expect(done.code).toBe(2);
    expect(JSON.parse(done.out)).toMatchObject({ error: { code: "usage" } });
  });

  it.each(["accounts remove", "accounts add one two", "status now", "--yes accounts"])(
    "refuses %s",
    async (command) => {
      expect((await run(command)).code).toBe(2);
    },
  );
});

// Guards: a password echoed to the screen, or a command waiting forever with nobody there.
describe("typed answers", () => {
  const typing = (keys: string, hidden: boolean) => {
    const input = new PassThrough();
    const output = new PassThrough();
    let shown = "";
    output.on("data", (data) => (shown += data));
    const typed = createAsk(() => input, output)("Password: ", { hidden });
    input.write(keys);
    return typed.then((value) => ({ value, shown }));
  };

  it("shows nothing of a hidden answer", async () => {
    const { value, shown } = await typing(`${SECRET}\r`, true);
    expect(value).toBe(SECRET);
    expect(shown).toBe("Password: \n");
  });

  it("echoes an ordinary answer", async () => {
    const { value, shown } = await typing("yes\r", false);
    expect(value).toBe("yes");
    expect(shown).toContain("yes");
  });

  it.each([
    ["Ctrl-C", "\u0003"],
    ["Ctrl-D", "\u0004"],
  ])("has no answer after %s", async (_label, key) => {
    expect((await typing(key, true)).value).toBeUndefined();
  });

  it("has no answer without a terminal", async () => {
    const ask = createAsk(() => undefined, new PassThrough());
    expect(await ask("Sure? ")).toBeUndefined();
  });

  it("reads only a real terminal, and nothing yet on Windows", () => {
    const terminal = { isTTY: true } as NodeJS.ReadStream;
    const pipe = { isTTY: false } as NodeJS.ReadStream;
    expect(terminalInput("darwin", terminal)).toBe(terminal);
    expect(terminalInput("linux", pipe)).toBeUndefined();
    expect(terminalInput("win32", terminal)).toBeUndefined();
  });
});
