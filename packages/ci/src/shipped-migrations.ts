import { createHash } from "node:crypto";

/** The hash of a migration file's text, line endings normalised so a Windows checkout hashes like Linux. */
export const migrationHash = (text: string): string =>
  createHash("sha256").update(text.replaceAll("\r\n", "\n")).digest("hex");

/**
 * What is wrong with the shipped migrations: one with an edited or missing file. A database written by a released
 * build already ran that SQL, so changing it only changes what new installs get.
 */
export function shippedMigrationProblems(
  shipped: Readonly<Record<string, string>>,
  files: Readonly<Record<string, string>>,
): string[] {
  return Object.entries(shipped).flatMap(([name, hash]) => {
    const text = files[name];
    if (text === undefined)
      return [`${name} was shipped and is missing: a released database already ran it`];
    return migrationHash(text) === hash
      ? []
      : [
          `${name} was shipped and has changed: add a new migration instead of editing a released one`,
        ];
  });
}
