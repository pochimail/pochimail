import type { FetchMessageObject, ImapConnection } from "@pochimail/net/egress/imap-connection";
import { systemSleep } from "@pochimail/net/egress/rate-limit";
import { z } from "zod";

// RFC 5530 codes that will not change on a second try; a bare NO names none.
const FOR_GOOD = new Set(["NOPERM", "CORRUPTION", "NONEXISTENT", "CANNOT", "UNKNOWN-CTE", "PARSE"]);
// IMAP's counterpart of an HTTP 500. The other codes say to come back later.
const SERVER_FAILED = "SERVERBUG";
const RETRY_DELAYS_MS = [1_000, 2_000];
// With nothing read after this many, the server is failing on everything: stop asking.
const GIVE_UP_AFTER = 3;

const refusalSchema = z.object({
  responseStatus: z.literal("NO"),
  serverResponseCode: z.string().optional(),
});

function kindOf(cause: unknown): "for-good" | "failing" | undefined {
  const refusal = refusalSchema.safeParse(cause).data;
  if (refusal === undefined) return undefined;
  const code = refusal.serverResponseCode;
  if (code === undefined || FOR_GOOD.has(code)) return "for-good";
  return code === SERVER_FAILED ? "failing" : undefined;
}

interface Readable {
  readonly fetched: FetchMessageObject[];
  /** One cause for each message the server will never hand over. */
  readonly refused: unknown[];
  /** One cause for each message the server still failed on after the retries. */
  readonly failing: unknown[];
}

type Query = Parameters<ImapConnection["fetchAll"]>[1];

type Fetched =
  | { messages: FetchMessageObject[] }
  | { cause: unknown; kind: "for-good" | "failing" };

/** One FETCH; a server failing on a lone message is asked again after a wait. */
async function ask(connection: ImapConnection, set: number[], query: Query): Promise<Fetched> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return { messages: await connection.fetchAll(set, query, { uid: true }) };
    } catch (cause) {
      const kind = kindOf(cause);
      if (kind === undefined) throw cause;
      const delay = RETRY_DELAYS_MS[attempt];
      if (kind === "for-good" || set.length > 1 || delay === undefined) return { cause, kind };
      await systemSleep(delay);
    }
  }
}

/**
 * Reads the UIDs of the open folder. A server refuses a whole FETCH for one bad message, so a
 * refused set is asked again in halves until that message is alone. Anything else throws.
 */
export async function fetchReadable(
  connection: ImapConnection,
  uids: number[],
  query: Query,
): Promise<Readable> {
  const found: Readable = { fetched: [], refused: [], failing: [] };
  const read = async (set: number[]): Promise<void> => {
    const answer = await ask(connection, set, query);
    if ("messages" in answer) {
      found.fetched.push(...answer.messages);
    } else if (set.length > 1) {
      const half = Math.ceil(set.length / 2);
      await read(set.slice(0, half));
      await read(set.slice(half));
    } else if (answer.kind === "for-good") {
      found.refused.push(answer.cause);
    } else {
      found.failing.push(answer.cause);
      if (found.fetched.length === 0 && found.failing.length >= GIVE_UP_AFTER) throw answer.cause;
    }
  };
  await read(uids);
  return found;
}
