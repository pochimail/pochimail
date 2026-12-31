import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import type { ImapFolderCounts } from "./cursor.ts";
import { readFolders } from "./folders.ts";
import { imapId } from "./mapping.ts";

/**
 * Every folder's counts, by the hash of its name: a name is the user's own text (ADR 0014).
 * Drafts are left out, since no stored mail is there and saving one rewrites it.
 */
export async function folderCounts(connection: ImapConnection): Promise<ImapFolderCounts> {
  const counts: ImapFolderCounts = {};
  const { every } = await readFolders(connection);
  for (const { path, draft } of every) {
    if (draft) continue;
    const status = await connection.status(path, {
      messages: true,
      uidNext: true,
      uidValidity: true,
    });
    // A folder the server will not count counts as gone.
    if (!status) continue;
    const { uidValidity, messages = 0, uidNext = 1 } = status;
    counts[imapId(path)] = [String(uidValidity), messages, uidNext];
  }
  return counts;
}

/** Whether a folder lost mail, or was removed or rebuilt: it holds less than what arrived adds up to. */
export const mailLeft = (before: ImapFolderCounts, now: ImapFolderCounts): boolean =>
  Object.entries(before).some(([folder, [validity, messages, uidNext]]) => {
    const after = now[folder];
    return after === undefined || after[0] !== validity || after[1] - messages < after[2] - uidNext;
  });
