import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import type { Handlers } from "#shared/ipc/server.ts";
import { withSignInNotices } from "./sign-in-notices.ts";

const keychain = {
  protection: async () => ({ level: "os-keychain" as const, backend: "test" }),
};

// Guards: the line gone after a restart with no account, or still there, or back, once one is connected.
it("says to reconnect across restarts until an account is connected", async () => {
  const directory = mkdtempSync(join(tmpdir(), "pochimail-reconnect-"));
  writeFileSync(join(directory, "reconnect-needed"), "");
  const stateWith = async (hasConnectedAccount: boolean) => {
    const handlers: Handlers = {
      procedures: {
        "app.state": () => ({ status: "ready", hasConnectedAccount, needsReauth: [] }),
      },
      subscriptions: {},
    };
    const launched = withSignInNotices(handlers, {
      databasePath: join(directory, "x.db"),
      secrets: keychain,
    });
    return (await launched.procedures["app.state"]?.(undefined))?.reconnect;
  };
  expect(await stateWith(false)).toBe(true);
  expect(await stateWith(false)).toBe(true);
  expect(await stateWith(true)).toBeUndefined();
  expect(await stateWith(false)).toBeUndefined();
});

// Guards: the sign-in-each-time line missing with no password manager, or shown with one.
it("says sign-ins end with the app only without a password manager", async () => {
  const directory = mkdtempSync(join(tmpdir(), "pochimail-reconnect-"));
  const handlers: Handlers = {
    procedures: {
      "app.state": () => ({ status: "ready", hasConnectedAccount: true, needsReauth: [] }),
    },
    subscriptions: {},
  };
  const stateWith = async (level: "basic-text" | "unavailable") => {
    const launched = withSignInNotices(handlers, {
      databasePath: join(directory, "x.db"),
      secrets: { protection: async () => ({ level }) },
    });
    return (await launched.procedures["app.state"]?.(undefined))?.sessionSignIn;
  };
  expect(await stateWith("basic-text")).toBe(true);
  expect(await stateWith("unavailable")).toBeUndefined();
});
