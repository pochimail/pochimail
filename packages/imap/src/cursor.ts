import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";

const SCOPE = "inbox";

/** `unseen` is the unread UIDs as ranges, kept only where the server has no CONDSTORE to say what changed. */
const markSchema = z.object({
  uidNext: z.number(),
  modseq: z.string(),
  unseen: z.string().optional(),
});

const folderSchema = z.object({
  uidValidity: z.string(),
  /** Where the last finished walk started; absent until the first one ends. */
  since: markSchema.optional(),
  /** The walk in progress: what the mailbox held when it started, and the lowest UID done. */
  walk: z.object({ head: markSchema, below: z.number() }).optional(),
});

/** UIDVALIDITY, message count and next UID of a folder. */
const countSchema = z.tuple([z.string(), z.number(), z.number()]);

/** INBOX's position, the Sent folder's once it has been read, and every folder's counts by hash. */
const positionSchema = folderSchema.extend({
  sent: folderSchema.optional(),
  folders: z.record(z.string(), countSchema).optional(),
});

export type ImapFolderCounts = Record<string, z.infer<typeof countSchema>>;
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

export function toRanges(uids: readonly number[]): string {
  const ranges: [number, number][] = [];
  for (const uid of [...uids].sort((a, b) => a - b)) {
    const last = ranges.at(-1);
    if (last && uid === last[1] + 1) last[1] = uid;
    else ranges.push([uid, uid]);
  }
  return ranges.map(([from, to]) => (from === to ? `${from}` : `${from}:${to}`)).join(",");
}

export function fromRanges(ranges: string): Set<number> {
  const uids = new Set<number>();
  for (const range of ranges === "" ? [] : ranges.split(",")) {
    const [from = 0, to = from] = range.split(":").map(Number);
    for (let uid = from; uid <= to; uid++) uids.add(uid);
  }
  return uids;
}
