import type { ImapConnection } from "@pochimail/net/egress/imap-connection";
import { fromRanges, type ImapFolderCounts, type ImapFolderPosition } from "./cursor.ts";
import type { Folders } from "./folders.ts";
import { imapId } from "./mapping.ts";

export interface FolderStatus {
  readonly uidValidity: string;
  readonly messages: number;
  readonly uidNext: number;
  /** "0" on a server without CONDSTORE. */
  readonly modseq: string;
  readonly unseen: number;
}

/**
 * Every folder's status, by the hash of its name: a name is the user's own text (ADR 0014).
 * Drafts are left out, since no stored mail is there and saving one rewrites it.
 */
export async function folderStatuses(
  connection: ImapConnection,
  { every }: Folders,
): Promise<Map<string, FolderStatus>> {
  const statuses = new Map<string, FolderStatus>();
  for (const { path, draft } of every) {
    if (draft) continue;
    const status = await connection.status(path, {
      messages: true,
      uidNext: true,
      uidValidity: true,
      highestModseq: true,
      unseen: true,
    });
    // A folder the server will not count counts as gone.
    if (!status) continue;
    const { uidValidity, messages = 0, uidNext = 1, highestModseq = 0, unseen = 0 } = status;
    statuses.set(imapId(path), {
      uidValidity: String(uidValidity),
      messages,
      uidNext,
      modseq: String(highestModseq),
      unseen,
    });
  }
  return statuses;
}

export const countsOf = (statuses: ReadonlyMap<string, FolderStatus>): ImapFolderCounts =>
  Object.fromEntries(
    [...statuses].map(([folder, s]) => [folder, [s.uidValidity, s.messages, s.uidNext]]),
  );

/** Whether a folder may hold something its position has not seen. */
export function changed(position: ImapFolderPosition | undefined, now: FolderStatus): boolean {
  if (position === undefined) return now.messages > 0;
  const { since, walk, uidValidity } = position;
  if (walk || !since || uidValidity !== now.uidValidity || since.uidNext !== now.uidNext)
    return true;
  if (since.modseq !== "0" && now.modseq !== "0") return since.modseq !== now.modseq;
  return since.unseen === undefined || fromRanges(since.unseen).size !== now.unseen;
}

/** Whether a folder lost mail, or was removed or rebuilt: it holds less than what arrived adds up to. */
export const mailLeft = (before: ImapFolderCounts, now: ImapFolderCounts): boolean =>
  Object.entries(before).some(([folder, [validity, messages, uidNext]]) => {
    const after = now[folder];
    return after === undefined || after[0] !== validity || after[1] - messages < after[2] - uidNext;
  });
