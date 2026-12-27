/// <reference types="vite/client" />

interface Window {
  pochimail: {
    requestWorkerPort: () => void;
    onOpenScreen: (
      listener: (screen: import("#shared/notifications.ts").NotificationScreen) => void,
    ) => () => void;
    openMailAppLink: (link: string) => Promise<void>;
    openGmailSearch: (search: import("#shared/gmail-search.ts").GmailSearch) => Promise<void>;
    openGmailMessage: (message: import("#shared/gmail-message.ts").GmailMessage) => Promise<void>;
    showInFinder: (path: string) => Promise<void>;
    chooseFolder: () => Promise<string | null>;
    eraseEverything: () => Promise<void>;
    setWindowTheme: (theme: import("#shared/window-chrome.ts").WindowTheme) => Promise<void>;
    updates: {
      state: () => Promise<import("#shared/update-calls.ts").UpdateState>;
      checkNow: () => Promise<import("#shared/update-calls.ts").CheckResult>;
      setAutoCheck: (enabled: boolean) => Promise<void>;
      dismiss: (version: string) => Promise<void>;
      download: () => Promise<void>;
      announcement: () => Promise<string | null>;
      onChanged: (listener: () => void) => () => void;
    };
    storage: {
      status: () => Promise<import("#shared/storage-calls.ts").StorageStatus>;
      setPassphrase: (
        passphrase: string,
      ) => Promise<import("#shared/storage-calls.ts").StorageOutcome>;
      storeUnprotected: () => Promise<import("#shared/storage-calls.ts").StorageOutcome>;
      unlock: (passphrase: string) => Promise<import("#shared/storage-calls.ts").StorageOutcome>;
      restart: () => Promise<void>;
    };
  };
}

declare const __POCHIMAIL_GALLERY__: boolean;
