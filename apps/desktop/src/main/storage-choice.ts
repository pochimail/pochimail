import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { z } from "zod";
import { writeFileAtomic } from "./atomic-write.ts";
import { DatabaseKeyError } from "./storage-key.ts";

const storageChoiceSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("unprotected") }),
  // Written by releases that asked for a passphrase; that data is set aside at start.
  z.object({ mode: z.literal("passphrase") }),
]);
type StorageChoice = z.infer<typeof storageChoiceSchema>;

const KEY_HEX = /^[0-9a-f]{64}$/i;

export const readStorageChoice = (
  file: string,
): Result<StorageChoice | undefined, DatabaseKeyError> => {
  if (!existsSync(file)) return ok(undefined);
  try {
    return ok(storageChoiceSchema.parse(JSON.parse(readFileSync(file, "utf8"))));
  } catch {
    return err(new DatabaseKeyError("choice-file-invalid"));
  }
};

export const writeStorageChoice = (file: string, choice: { mode: "unprotected" }): void =>
  writeFileAtomic(file, JSON.stringify(choice));

export const createUnprotectedKey = (file: string): Buffer => {
  const key = randomBytes(32);
  writeFileAtomic(file, key.toString("hex"));
  return key;
};

export const readUnprotectedKey = (file: string): Result<Buffer, DatabaseKeyError> => {
  try {
    const hex = readFileSync(file, "utf8");
    return KEY_HEX.test(hex)
      ? ok(Buffer.from(hex, "hex"))
      : err(new DatabaseKeyError("key-file-invalid"));
  } catch {
    return err(new DatabaseKeyError("key-file-invalid"));
  }
};
