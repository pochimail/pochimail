import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Handlers } from "#shared/ipc/server.ts";
import { RECONNECT_FILE } from "#shared/reconnect-marker.ts";

/** Says in `app.state` that an account must be connected again, until one is. */
export const withReconnectNotice = (handlers: Handlers, userData: string): Handlers => {
  const marker = join(userData, RECONNECT_FILE);
  const appState = handlers.procedures["app.state"];
  return {
    ...handlers,
    procedures: {
      ...handlers.procedures,
      "app.state": async (input) => {
        const state = await appState?.(input);
        if (state === undefined) throw new Error("app.state has no handler");
        if (state.hasConnectedAccount) rmSync(marker, { force: true });
        return existsSync(marker) ? { ...state, reconnect: true } : state;
      },
    },
  };
};
