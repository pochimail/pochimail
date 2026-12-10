import { createHash } from "node:crypto";

export const migrationHash = (text: string): string =>
  createHash("sha256").update(text.replaceAll("\r\n", "\n")).digest("hex");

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
