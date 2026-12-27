import { storageChannels } from "#shared/storage-calls.ts";
import { restartApp } from "./erase-local-data.ts";
import { type IpcHandle, onlyFromAppPage } from "./ipc-guard.ts";
import type { StorageGate } from "./storage-gate.ts";

type StorageCallDeps = {
  ipc: { handle: IpcHandle };
  gate: StorageGate;
  app: Parameters<typeof restartApp>[0];
  isAppUrl: (url: string) => boolean;
};

export const registerStorageCalls = ({ ipc, gate, app, isAppUrl }: StorageCallDeps): void => {
  const guarded = onlyFromAppPage(isAppUrl);
  ipc.handle(
    storageChannels.status,
    guarded(() => gate.status()),
  );
  ipc.handle(
    storageChannels.setPassphrase,
    guarded((passphrase) => gate.setPassphrase(passphrase)),
  );
  ipc.handle(
    storageChannels.storeUnprotected,
    guarded(() => gate.storeUnprotected()),
  );
  ipc.handle(
    storageChannels.unlock,
    guarded((passphrase) => gate.unlock(passphrase)),
  );
  ipc.handle(
    storageChannels.restart,
    guarded(() => restartApp(app, process.env.APPIMAGE)),
  );
};
