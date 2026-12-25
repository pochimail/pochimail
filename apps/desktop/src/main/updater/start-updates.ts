import { join } from "node:path";
import type { Logger } from "@pochimail/logger/logger";
import { egressPolicy } from "@pochimail/net/egress/allowlist";
import type { StreamFetch } from "@pochimail/net/egress/model-download";
import { createVersionFileReader } from "@pochimail/net/egress/version-file";
import type { Timer } from "@pochimail/pipeline/event-batching";
import { isReleaseBuild } from "#main/release-build.ts";
import { updateChannels, VERSION_FILE_URL } from "#shared/update-calls.ts";
import { registerUpdateCalls, type UpdateCallDeps } from "./update-calls.ts";
import { createUpdatePreferences, UPDATE_PREFERENCES_FILE } from "./update-preferences.ts";
import { createUpdateService } from "./update-service.ts";

const realTimer: Timer = {
  set: (fn, ms) => {
    const handle = setTimeout(fn, ms);
    return () => clearTimeout(handle);
  },
};

export type StartUpdatesDeps = Pick<UpdateCallDeps, "ipc" | "openExternal" | "isAppUrl"> & {
  app: {
    getVersion(): string;
    getPath(name: "userData"): string;
    on(event: "will-quit", listener: () => void): unknown;
  };
  releaseBuild?: boolean;
  env?: { readonly POCHIMAIL_SMOKE?: string | undefined };
  windows: () => readonly { webContents: { send: (channel: string) => void } }[];
  timer?: Timer;
  logger: Logger;
  fetch?: StreamFetch;
};

export const startUpdates = (deps: StartUpdatesDeps): void => {
  const read = createVersionFileReader({
    allowlist: egressPolicy.createForUpdateCheck(),
    ...(deps.fetch === undefined ? {} : { fetch: deps.fetch }),
    logger: deps.logger,
  });
  const service = createUpdateService({
    enabled:
      (deps.releaseBuild ?? isReleaseBuild()) && (deps.env ?? process.env).POCHIMAIL_SMOKE !== "1",
    currentVersion: deps.app.getVersion(),
    fetchVersionFile: () => read(VERSION_FILE_URL),
    timer: deps.timer ?? realTimer,
    preferences: createUpdatePreferences(
      join(deps.app.getPath("userData"), UPDATE_PREFERENCES_FILE),
    ),
    logger: deps.logger,
  });
  registerUpdateCalls({
    ...deps,
    service,
    broadcastChanged: () => {
      for (const window of deps.windows()) window.webContents.send(updateChannels.changed);
    },
  });
  service.start();
  deps.app.on("will-quit", service.stop);
};
