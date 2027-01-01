import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";
import { GRAPH_ROOT } from "./api.ts";

const GRAPH_CURSOR_SCOPE = "inbox";

/** A stored link is followed with the access token, so it may only point at Graph. */
export const linkSchema = z.string().startsWith(`${GRAPH_ROOT}/`);

// Raised when stored mail has to be read once more; 2 added sizes.
const VERSION = 2;

const positionSchema = z.object({
  version: z.literal(VERSION),
  /** The delta link of each folder already walked. */
  links: z.record(z.string(), linkSchema),
  /** The folders still to read in this round, the current one first. */
  queue: z.array(z.string()),
  /** The next page of the current folder. */
  next: linkSchema.nullable(),
});
export type GraphPosition = Omit<z.infer<typeof positionSchema>, "version">;

export const encodeCursor = (position: GraphPosition): SyncCursor => ({
  scope: GRAPH_CURSOR_SCOPE,
  token: JSON.stringify({ version: VERSION, ...position }),
});

export function decodeCursor(cursor: SyncCursor | null): GraphPosition | null {
  if (cursor === null) return null;
  try {
    return positionSchema.safeParse(JSON.parse(cursor.token)).data ?? null;
  } catch {
    return null;
  }
}
