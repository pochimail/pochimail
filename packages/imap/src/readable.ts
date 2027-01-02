import type { FetchMessageObject, ImapConnection } from "@pochimail/net/egress/imap-connection";
import { z } from "zod";

// RFC 5530 codes that will not change on a second try; a bare NO names none.
const FOR_GOOD = new Set(["NOPERM", "CORRUPTION", "NONEXISTENT", "CANNOT", "UNKNOWN-CTE", "PARSE"]);
const refusalSchema = z.object({
  responseStatus: z.literal("NO"),
  serverResponseCode: z.string().optional(),
});

function refusedForGood(cause: unknown): boolean {
  const refusal = refusalSchema.safeParse(cause).data;
  if (refusal === undefined) return false;
  return refusal.serverResponseCode === undefined || FOR_GOOD.has(refusal.serverResponseCode);
}

interface Readable {
  readonly fetched: FetchMessageObject[];
  /** One cause for each message the server will not hand over. */
  readonly refused: unknown[];
}

/**
 * Reads the UIDs of the open folder. A server refuses a whole FETCH for one bad message, so a
 * refused set is asked again in halves until that message is alone. Anything else throws.
 */
export async function fetchReadable(
  connection: ImapConnection,
  uids: number[],
  query: Parameters<ImapConnection["fetchAll"]>[1],
): Promise<Readable> {
  try {
    return { fetched: await connection.fetchAll(uids, query, { uid: true }), refused: [] };
  } catch (cause) {
    if (!refusedForGood(cause)) throw cause;
    if (uids.length === 1) return { fetched: [], refused: [cause] };
    const half = Math.ceil(uids.length / 2);
    const first = await fetchReadable(connection, uids.slice(0, half), query);
    const second = await fetchReadable(connection, uids.slice(half), query);
    return {
      fetched: [...first.fetched, ...second.fetched],
      refused: [...first.refused, ...second.refused],
    };
  }
}
