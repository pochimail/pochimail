import { join } from "node:path";
import { type App, type BrowserWindow, utilityProcess } from "electron";
import { smokeRuntimes } from "./smoke-runtimes.ts";
import { smokeStorage } from "./smoke-storage.ts";
import type { KeyVault } from "./storage-key.ts";

/** The packaged app's own check: once the window loads, prove storage and runtimes, then quit. */
export const smokeOnLoad = (
  app: Pick<App, "getVersion" | "quit">,
  window: BrowserWindow,
  vault: KeyVault,
): void => {
  window.webContents.once("did-finish-load", () => {
    process.stdout.write(`smoke:window-loaded version=${app.getVersion()}\n`);
    void smokeStorage({
      vault,
      keyFile: process.env.POCHIMAIL_SMOKE_KEY_FILE,
      fork: () =>
        utilityProcess.fork(join(import.meta.dirname, "storage-smoke.js"), [], {
          serviceName: "pochimail-storage-smoke",
        }),
    })
      .then(() =>
        smokeRuntimes(() =>
          utilityProcess.fork(join(import.meta.dirname, "runtime-smoke.js"), [], {
            serviceName: "pochimail-runtime-smoke",
          }),
        ),
      )
      .finally(() => app.quit());
  });
};
