import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { MailCountPage, ReadSince } from "@pochimail/mailbox/ports/mail-history";
import { z } from "zod";
import { GMAIL_QUOTA_UNITS } from "./api.ts";
import type { GmailClient } from "./client.ts";
import { dateQuery } from "./cursor.ts";
import { listMessages } from "./listings.ts";

const COUNT_PAGE_SIZE = 500;

const stateSchema = z.object({
  /** The band being listed, newest first. */
  band: z.number(),
  pageToken: z.string(),
  sizes: z.array(z.number()),
});

function stateOf(page: string | null) {
  if (page === null) return { band: 0, pageToken: "", sizes: [] };
  try {
    return stateSchema.safeParse(JSON.parse(page)).data;
  } catch {
    return undefined;
  }
}

/** The dates asked, newest first and each once; everything is the oldest. */
const boundsOf = (since: readonly ReadSince[]): ReadSince[] => [
  ...[...new Set(since.filter((date) => date !== null))].sort().reverse(),
  ...(since.includes(null) ? [null] : []),
];

/**
 * Gmail gives no total for a search, so ids are listed, one band between two dates after another:
 * a date is counted once the bands down to it are.
 */
export async function countSince(
  client: GmailClient,
  perMinute: number,
  since: readonly ReadSince[],
  page: string | null,
  signal: CancelSignal,
): AsyncResult<MailCountPage, MailProviderError> {
  const state = stateOf(page);
  const bounds = boundsOf(since);
  const lower = state && bounds[state.band];
  if (state === undefined || lower === undefined)
    return err(new ProviderFailed("Unexpected Gmail count page"));
  const listed = await listMessages(client, signal, {
    maxResults: COUNT_PAGE_SIZE,
    ...dateQuery(lower, state.band === 0 ? null : (bounds[state.band - 1] ?? null)),
    ...(state.pageToken === "" ? {} : { pageToken: state.pageToken }),
  });
  if (!listed.ok) return listed;

  const sizes = [...state.sizes];
  sizes[state.band] = (sizes[state.band] ?? 0) + listed.value.messages.length;
  const pageToken = listed.value.nextPageToken ?? "";
  const band = pageToken === "" ? state.band + 1 : state.band;
  return ok({
    depths: since.map((date) => {
      const last = bounds.indexOf(date);
      const found = sizes.slice(0, last + 1).reduce((sum, size) => sum + size, 0);
      return { found, final: band > last };
    }),
    perMinute: Math.max(1, Math.floor(perMinute / GMAIL_QUOTA_UNITS.messagesGet)),
    next: band < bounds.length ? JSON.stringify({ band, pageToken, sizes }) : null,
  });
}
