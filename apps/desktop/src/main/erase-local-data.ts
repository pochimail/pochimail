import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Logger } from "@pochimail/logger/logger";
import { t } from "@pochimail/ui/i18n/format.ts";
import { localeFromLanguages } from "@pochimail/ui/i18n/locale.ts";
import { causeName } from "#shared/cause-name.ts";
import { CLI_FILE, CLI_SOCKET_FILE } from "#shared/cli-socket.ts";
import { RECONNECT_FILE } from "#shared/reconnect-marker.ts";
import { tempPathFor, writeFileAtomic } from "./atomic-write.ts";
import { databasePathFor } from "./database-path.ts";
import { MODELS_DIR } from "./host-env.ts";
import { SECRETS_FILE } from "./secret-vault.ts";
import { SET_ASIDE_DIR } from "./set-aside.ts";
import { isHiddenLaunch } from "./single-instance.ts";
import { STORAGE_FILES } from "./storage-gate.ts";
import type { KeyVault } from "./storage-key.ts";
import { UPDATE_PREFERENCES_FILE } from "./updater/update-preferences.ts";

const PENDING_FILE = "erase.pending";
// Windows keeps a file locked for a moment after the process that held it has gone.
const RETRY_LOCKED = { maxRetries: 5, retryDelay: 100 };

const localFiles = (userData: string): string[] => {
  const database = databasePathFor(userData);
  const written = [
    ...Object.values(STORAGE_FILES),
    SECRETS_FILE,
    UPDATE_PREFERENCES_FILE,
    RECONNECT_FILE,
    CLI_FILE,
    CLI_SOCKET_FILE,
  ].map((name) => join(userData, name));
  return [
    ...written.flatMap((path) => [path, tempPathFor(path)]),
    database,
    `${database}-wal`,
    `${database}-shm`,
    `${database}-journal`,
  ];
};

type EraseApp = {
  getPath(name: "userData"): string;
  relaunch(options: { execPath?: string; args: string[] }): void;
  quit(): void;
};

export const restartApp = (
  app: Pick<EraseApp, "relaunch" | "quit">,
  appImage: string | undefined,
): void => {
  // An AppImage's own executable lives in a mount that is gone after quitting.
  // A restart is asked for in a window, so the next run must open one.
  const args = process.argv.slice(1).filter((arg) => !isHiddenLaunch([arg]));
  app.relaunch(appImage === undefined ? { args } : { execPath: appImage, args });
  app.quit();
};

export const restartToErase = (app: EraseApp, appImage: string | undefined): void => {
  writeFileAtomic(join(app.getPath("userData"), PENDING_FILE), "");
  restartApp(app, appImage);
};

export const finishPendingErase = async (deps: {
  app: Pick<EraseApp, "getPath" | "quit"> & {
    getPreferredSystemLanguages(): string[];
    dock?: { show(): Promise<void> } | undefined;
  };
  dialog: { showErrorBox(title: string, content: string): void };
  browser: { clearStorageData(): Promise<void>; clearCache(): Promise<void> };
  vault: Pick<KeyVault, "eraseKey">;
  logger: Pick<Logger, "error">;
}): Promise<boolean> => {
  const userData = deps.app.getPath("userData");
  const pending = join(userData, PENDING_FILE);
  if (!existsSync(pending)) return true;
  try {
    await deps.browser.clearStorageData();
    await deps.browser.clearCache();
    for (const path of localFiles(userData)) rmSync(path, { force: true, ...RETRY_LOCKED });
    for (const directory of [MODELS_DIR, SET_ASIDE_DIR, "cli-client"])
      rmSync(join(userData, directory), { recursive: true, force: true, ...RETRY_LOCKED });
    await deps.vault.eraseKey?.();
    rmSync(pending, RETRY_LOCKED);
    return true;
  } catch (cause) {
    deps.logger.error(`local data could not be erased (${causeName(cause)})`, {
      operation: "start",
      code: "storage.failed",
    });
    const locale = localeFromLanguages(deps.app.getPreferredSystemLanguages());
    // The Mac bundle has no Dock icon until asked, and the dialog needs one to be found.
    await deps.app.dock?.show();
    deps.dialog.showErrorBox(
      t("erase.blocked.title", undefined, { locale }),
      t("erase.blocked.body", { folder: userData }, { locale }),
    );
    deps.app.quit();
    return false;
  }
};
