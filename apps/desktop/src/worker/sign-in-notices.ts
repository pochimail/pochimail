import { existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ProtectionState } from "#shared/ipc/secrets.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { RECONNECT_FILE } from "#shared/reconnect-marker.ts";

/**
 * Says in `app.state` that an account must be connected again, until one is, and that sign-ins end
 * when the app closes.
 */
export const withSignInNotices = (
  handlers: Handlers,
  start: { databasePath: string; secrets: { protection: () => Promise<ProtectionState> } },
): Handlers => {
  const marker = join(dirname(start.databasePath), RECONNECT_FILE);
  const appState = handlers.procedures["app.state"];
  return {
    ...handlers,
    procedures: {
      ...handlers.procedures,
      "app.state": async (input) => {
        const state = await appState?.(input);
        if (state === undefined) throw new Error("app.state has no handler");
        if (state.hasConnectedAccount) rmSync(marker, { force: true });
        const { level } = await start.secrets.protection();
        return {
          ...state,
          ...(existsSync(marker) ? { reconnect: true } : {}),
          ...(level === "basic-text" ? { sessionSignIn: true } : {}),
        };
      },
    },
  };
};
