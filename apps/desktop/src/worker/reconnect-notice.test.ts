import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import type { Handlers } from "#shared/ipc/server.ts";
import { withReconnectNotice } from "./reconnect-notice.ts";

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
    const launched = withReconnectNotice(handlers, directory);
    return (await launched.procedures["app.state"]?.(undefined))?.reconnect;
  };
  expect(await stateWith(false)).toBe(true);
  expect(await stateWith(false)).toBe(true);
  expect(await stateWith(true)).toBeUndefined();
  expect(await stateWith(false)).toBeUndefined();
});
