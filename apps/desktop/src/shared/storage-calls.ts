import { z } from "zod";

export const storageChannels = {
  status: "storage:status",
  setPassphrase: "storage:set-passphrase",
  storeUnprotected: "storage:store-unprotected",
  unlock: "storage:unlock",
  restart: "storage:restart",
} as const;

export const PASSPHRASE_MIN_LENGTH = 12;
const PASSPHRASE_MAX_LENGTH = 256;

export const passphraseSchema = z.string().min(PASSPHRASE_MIN_LENGTH).max(PASSPHRASE_MAX_LENGTH);
export const unlockPassphraseSchema = z.string().min(1).max(PASSPHRASE_MAX_LENGTH);

export const storageStatusSchema = z.enum(["ready", "choose", "locked", "blocked"]);
export type StorageStatus = z.infer<typeof storageStatusSchema>;

export const storageOutcomeSchema = z.enum(["ready", "wrong-passphrase", "failed"]);
export type StorageOutcome = z.infer<typeof storageOutcomeSchema>;
