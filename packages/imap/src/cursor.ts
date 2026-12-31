import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";

const SCOPE = "inbox";

const markSchema = z.object({ uidNext: z.number(), modseq: z.string() });

const folderSchema = z.object({
  uidValidity: z.string(),
  /** Where the last finished walk started; absent until the first one ends. */
  since: markSchema.optional(),
  /** The walk in progress: what the mailbox held when it started, and the lowest UID done. */
  walk: z.object({ head: markSchema, below: z.number() }).optional(),
});

/** INBOX's position, and the Sent folder's once it has been read. */
const positionSchema = folderSchema.extend({ sent: folderSchema.optional() });

export type ImapMark = z.infer<typeof markSchema>;
export type ImapFolderPosition = z.infer<typeof folderSchema>;
export type ImapPosition = z.infer<typeof positionSchema>;

export function encodeCursor(position: ImapPosition): SyncCursor {
  return { scope: SCOPE, token: JSON.stringify(position) };
}

export function decodeCursor(cursor: SyncCursor | null): ImapPosition | null {
  if (cursor === null) return null;
  try {
    return positionSchema.safeParse(JSON.parse(cursor.token)).data ?? null;
  } catch {
    return null;
  }
}
