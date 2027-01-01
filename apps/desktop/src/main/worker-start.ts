import type { Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import type { MessageChannelMain, MessagePortMain } from "electron";
import { causeName } from "#shared/cause-name.ts";
import { serveFolderPicker } from "#shared/ipc/folder-picker.ts";
import { type EmailApps, serveEmailApps, serveOpenBrowser } from "#shared/ipc/open-browser.ts";
import { serveSecrets } from "#shared/ipc/secrets.ts";
import type { SecretVault } from "./secret-vault.ts";
import type { DatabaseKeyError } from "./storage-key.ts";

export const startWorker = (
  worker: { postMessage: (message: unknown, transfer: MessagePortMain[]) => void },
  secrets: SecretVault,
  databaseKey: Buffer | undefined,
  profile: { databasePath: string; appVersion: string },
  createChannel: () => Pick<MessageChannelMain, "port1" | "port2">,
  openExternal: (url: string) => Promise<void> = async () => {
    throw new Error("no system browser");
  },
  chooseFolder: () => Promise<string | null> = async () => null,
  emailApps: EmailApps = { hasMailApp: async () => false, open: async () => false },
): void => {
  const { port1, port2 } = createChannel();
  const transport = {
    post: (message: unknown) => port1.postMessage(message),
    onMessage: (handler: (data: unknown) => void) =>
      port1.on("message", (event) => handler(event.data)),
  };
  serveSecrets(transport, secrets);
  serveOpenBrowser(transport, openExternal);
  serveEmailApps(transport, emailApps);
  serveFolderPicker(transport, chooseFolder);
  port1.start();
  worker.postMessage(
    {
      type: "start",
      ...profile,
      ...(databaseKey === undefined ? {} : { databaseKey }),
    },
    [port2],
  );
};

export const bootWorker = async (options: {
  worker: {
    postMessage: (message: unknown, transfer: MessagePortMain[]) => void;
    kill: () => void;
  };
  secrets: SecretVault;
  databasePath: string;
  appVersion: string;
  loadKey: () => Promise<Result<Buffer | undefined, DatabaseKeyError>>;
  createChannel: () => Pick<MessageChannelMain, "port1" | "port2">;
  openExternal?: (url: string) => Promise<void>;
  chooseFolder?: () => Promise<string | null>;
  emailApps?: EmailApps;
  logger: Logger;
}): Promise<boolean> => {
  const { worker, secrets, loadKey, createChannel, logger } = options;
  let thrown = "unexpected";
  const key = await loadKey().catch((cause: unknown) => {
    thrown = `unexpected, ${causeName(cause)}`;
    return undefined;
  });
  if (key === undefined || !key.ok) {
    const reason = key?.ok === false ? key.error.reason.replaceAll("-", " ") : thrown;
    logger.error(`database key unavailable (${reason}), worker not started`, {
      operation: "start",
      code: "storage.failed",
    });
    worker.kill();
    return false;
  }
  try {
    startWorker(
      worker,
      secrets,
      key.value,
      { databasePath: options.databasePath, appVersion: options.appVersion },
      createChannel,
      options.openExternal,
      options.chooseFolder,
      options.emailApps,
    );
  } finally {
    key.value?.fill(0);
  }
  return true;
};
