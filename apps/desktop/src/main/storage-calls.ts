import { storageChannels } from "#shared/storage-calls.ts";
import { type IpcHandle, onlyFromAppPage } from "./ipc-guard.ts";
import type { StorageGate } from "./storage-gate.ts";

export type StorageCallDeps = {
  ipc: { handle: IpcHandle };
  gate: StorageGate;
  isAppUrl: (url: string) => boolean;
};

export const registerStorageCalls = ({ ipc, gate, isAppUrl }: StorageCallDeps): void => {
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
};
