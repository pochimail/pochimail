import { contextBridge, ipcRenderer } from "electron";
import { type GmailMessage, gmailMessageSchema } from "#shared/gmail-message.ts";
import { type GmailSearch, gmailSearchSchema, gmailSearchUrl } from "#shared/gmail-search.ts";
import {
  type NotificationScreen,
  notificationScreenSchema,
  openScreenChannel,
} from "#shared/notifications.ts";
import {
  chosenFolderSchema,
  folderPathSchema,
  mailAppLinkSchema,
  osChannels,
} from "#shared/os-calls.ts";
import {
  passphraseSchema,
  storageChannels,
  storageOutcomeSchema,
  storageStatusSchema,
  unlockPassphraseSchema,
} from "#shared/storage-calls.ts";
import {
  announcementSchema,
  autoCheckSchema,
  checkResultSchema,
  updateChannels,
  updateStateSchema,
  versionSchema,
} from "#shared/update-calls.ts";
import {
  type WindowTheme,
  windowChromeChannels,
  windowThemeSchema,
} from "#shared/window-chrome.ts";

let port: MessagePort | undefined;
let requested = false;

const deliver = (): void => {
  if (port === undefined || !requested) return;
  window.postMessage("pochimail:worker-port", "*", [port]);
  port = undefined;
};

ipcRenderer.once("worker-port", (event) => {
  port = event.ports[0];
  deliver();
});

let screenListener: ((screen: NotificationScreen) => void) | undefined;
let pendingScreen: NotificationScreen | undefined;

ipcRenderer.on(openScreenChannel, (_event, screen: unknown) => {
  const parsed = notificationScreenSchema.safeParse(screen);
  if (!parsed.success) return;
  if (screenListener === undefined) pendingScreen = parsed.data;
  else screenListener(parsed.data);
});

const api = {
  requestWorkerPort: (): void => {
    requested = true;
    deliver();
  },
  onOpenScreen: (listener: (screen: NotificationScreen) => void): (() => void) => {
    screenListener = listener;
    if (pendingScreen !== undefined) {
      listener(pendingScreen);
      pendingScreen = undefined;
    }
    return () => {
      if (screenListener === listener) screenListener = undefined;
    };
  },
  openMailAppLink: (link: string): Promise<void> =>
    ipcRenderer.invoke(osChannels.openMailAppLink, mailAppLinkSchema.parse(link)),
  openGmailSearch: (search: GmailSearch): Promise<void> =>
    ipcRenderer.invoke(osChannels.openGmailSearch, gmailSearchUrl(gmailSearchSchema.parse(search))),
  openGmailMessage: (message: GmailMessage): Promise<void> =>
    ipcRenderer.invoke(osChannels.openGmailMessage, gmailMessageSchema.parse(message)),
  showInFinder: (path: string): Promise<void> =>
    ipcRenderer.invoke(osChannels.showInFinder, folderPathSchema.parse(path)),
  chooseFolder: async (): Promise<string | null> =>
    chosenFolderSchema.parse(await ipcRenderer.invoke(osChannels.chooseFolder)),
  eraseEverything: (): Promise<void> => ipcRenderer.invoke(osChannels.eraseEverything),
  setWindowTheme: (theme: WindowTheme): Promise<void> =>
    ipcRenderer.invoke(windowChromeChannels.setTheme, windowThemeSchema.parse(theme)),
  updates: {
    state: async () => updateStateSchema.parse(await ipcRenderer.invoke(updateChannels.state)),
    checkNow: async () =>
      checkResultSchema.parse(await ipcRenderer.invoke(updateChannels.checkNow)),
    setAutoCheck: (enabled: boolean): Promise<void> =>
      ipcRenderer.invoke(updateChannels.setAutoCheck, autoCheckSchema.parse(enabled)),
    dismiss: (version: string): Promise<void> =>
      ipcRenderer.invoke(updateChannels.dismiss, versionSchema.parse(version)),
    download: (): Promise<void> => ipcRenderer.invoke(updateChannels.download),
    announcement: async () =>
      announcementSchema.parse(await ipcRenderer.invoke(updateChannels.announcement)),
    onChanged: (listener: () => void): (() => void) => {
      const forward = (): void => listener();
      ipcRenderer.on(updateChannels.changed, forward);
      return () => ipcRenderer.removeListener(updateChannels.changed, forward);
    },
  },
  storage: {
    status: async () => storageStatusSchema.parse(await ipcRenderer.invoke(storageChannels.status)),
    setPassphrase: async (passphrase: string) =>
      storageOutcomeSchema.parse(
        await ipcRenderer.invoke(storageChannels.setPassphrase, passphraseSchema.parse(passphrase)),
      ),
    storeUnprotected: async () =>
      storageOutcomeSchema.parse(await ipcRenderer.invoke(storageChannels.storeUnprotected)),
    unlock: async (passphrase: string) =>
      storageOutcomeSchema.parse(
        await ipcRenderer.invoke(storageChannels.unlock, unlockPassphraseSchema.parse(passphrase)),
      ),
    restart: (): Promise<void> => ipcRenderer.invoke(storageChannels.restart),
  },
};

contextBridge.exposeInMainWorld("pochimail", api);
