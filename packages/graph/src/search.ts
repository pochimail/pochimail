import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailMatches } from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";
import { GRAPH_BASE, idPageSchema } from "./api.ts";
import { BadRequest, type GraphClient } from "./client.ts";
import { linkSchema } from "./cursor.ts";

const SEARCH_PAGE_SIZE = 40;
// Graph returns no more than this for one search, newest first.
const SEARCH_CAP = 1000;
const searchPageSchema = z.object({
  term: z.number().int().nonnegative(),
  link: linkSchema.nullable(),
  before: z.iso.date().nullable().default(null),
  found: z.number().int().nonnegative().default(0),
});
type SearchPosition = z.infer<typeof searchPageSchema>;

const nextTerm = ({ term }: Pick<SearchPosition, "term">): SearchPosition => ({
  term: term + 1,
  link: null,
  before: null,
  found: 0,
});

/** On through the results; past the cap, the same word again from the oldest day reached. */
function nextSearch(
  at: SearchPosition,
  link: string | null,
  returned: number,
  messages: readonly IncomingMessage[],
): SearchPosition {
  const found = at.found + returned;
  if (link !== null) return { ...at, link, found };
  const oldest = messages
    .map((m) => m.receivedAt)
    .sort()[0]
    ?.slice(0, 10);
  if (found < SEARCH_CAP || oldest === undefined || oldest === at.before) return nextTerm(at);
  return { term: at.term, link: null, before: oldest, found: 0 };
}

function searchUrl(clause: string, before: string | null): string {
  const query = before === null ? clause : `${clause} AND received<=${before}`;
  return `${GRAPH_BASE}/messages?$search=${encodeURIComponent(`"${query}"`)}&$select=id&$top=${SEARCH_PAGE_SIZE}`;
}

function parsedJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

/** Each clause is searched in turn, so each gets the whole result cap. */
export async function searchPage(
  client: GraphClient,
  read: (ids: readonly string[]) => AsyncResult<IncomingMessage[], MailProviderError>,
  clauses: readonly string[],
  page: string | null,
  signal: CancelSignal,
): AsyncResult<MailMatches, MailProviderError> {
  const at = searchPageSchema.safeParse(parsedJson(page)).data ?? nextTerm({ term: -1 });
  const clause = clauses[at.term];
  if (clause === undefined) return ok({ messages: [], next: null });
  const matches = (messages: IncomingMessage[], next: SearchPosition): MailMatches => ({
    messages,
    next: next.term < clauses.length ? JSON.stringify(next) : null,
  });
  const reply = await client.get({ url: at.link ?? searchUrl(clause, at.before), signal });
  if (!reply.ok) {
    // A server that refuses the dated query must not stop the words after this one.
    if (at.before !== null && reply.error instanceof BadRequest)
      return ok(matches([], nextTerm(at)));
    return reply;
  }
  const parsed = idPageSchema.safeParse(reply.value.json);
  if (!parsed.success) return err(new ProviderFailed("Unexpected Graph search"));
  const link = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data ?? null;
  const messages = await read(parsed.data.value.map((m) => m.id));
  if (!messages.ok) return messages;
  const next = nextSearch(at, link, parsed.data.value.length, messages.value);
  return ok(matches(messages.value, next));
}
