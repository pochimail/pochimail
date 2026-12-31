import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { messageIdSchema } from "@pochimail/kernel/schemas";
import type { MailboxStatePage } from "@pochimail/mailbox/ports/mail-reader";
import { z } from "zod";
import { GRAPH_BASE, idPageSchema, parentSchema } from "./api.ts";
import type { GraphClient } from "./client.ts";
import { linkSchema } from "./cursor.ts";
import { type Folders, mailFolders } from "./folders.ts";

const ID_QUERY = "$select=id&$top=500";

const listingsSchema = z
  .array(z.object({ place: z.enum(["inbox", "trash", "kept"]), url: linkSchema }))
  .min(1);
type Listings = z.infer<typeof listingsSchema>;

const inFolder = (id: string): string =>
  `${GRAPH_BASE}/mailFolders/${encodeURIComponent(id)}/messages?${ID_QUERY}`;

/** `/messages` is the whole mailbox, Deleted Items included: the trash listings come on top. */
const listingsOf = ({ inbox, binned }: Folders): Listings => [
  ...(inbox === null ? [] : [{ place: "inbox" as const, url: inFolder(inbox) }]),
  ...[...binned].map((id) => ({ place: "trash" as const, url: inFolder(id) })),
  { place: "kept", url: `${GRAPH_BASE}/messages?${ID_QUERY}` },
];

function parsedPage(page: string): Listings | undefined {
  try {
    return listingsSchema.safeParse(JSON.parse(page)).data;
  } catch {
    return undefined;
  }
}

/** A page token holds the listings still to read, the current one first. */
export async function mailboxState(
  client: GraphClient,
  page: string | null,
  signal: CancelSignal,
): AsyncResult<MailboxStatePage, MailProviderError> {
  let listings: Listings | undefined;
  if (page === null) {
    const folders = await mailFolders(client, signal);
    if (!folders.ok) return folders;
    listings = listingsOf(folders.value);
  } else listings = parsedPage(page);
  const [at, ...rest] = listings ?? [];
  if (at === undefined) return err(new ProviderFailed("Unexpected Graph state page"));
  const reply = await client.get({ url: at.url, signal });
  if (!reply.ok) return reply;
  const parsed = idPageSchema.safeParse(reply.value.json);
  if (!parsed.success) return err(new ProviderFailed("Unexpected Graph message list"));
  const next = linkSchema.safeParse(parsed.data["@odata.nextLink"]).data;
  const left = next === undefined ? rest : [{ place: at.place, url: next }, ...rest];
  return ok({
    place: at.place,
    ids: parsed.data.value.map((m) => messageIdSchema.parse(m.id)),
    next: left.length === 0 ? null : JSON.stringify(left),
  });
}

/** The folder each message is in now; null for one Graph answers 404 for. */
async function parentsOf(
  client: GraphClient,
  ids: readonly string[],
  signal: CancelSignal,
): AsyncResult<ReadonlyMap<string, string | null>, MailProviderError> {
  const replies = await client.perMessage(ids, "?$select=parentFolderId", signal);
  const parents = new Map<string, string | null>();
  for (const [i, reply] of replies.entries()) {
    if (!reply.ok) return reply;
    const id = ids[i] as string;
    if (reply.value.status === 404) {
      parents.set(id, null);
      continue;
    }
    const parsed = parentSchema.safeParse(reply.value.json);
    if (!parsed.success) return err(new ProviderFailed("Unexpected Graph message"));
    parents.set(id, parsed.data.parentFolderId);
  }
  return ok(parents);
}

export async function missingIds(
  client: GraphClient,
  ids: readonly MessageId[],
  signal: CancelSignal,
): AsyncResult<readonly MessageId[], MailProviderError> {
  const parents = await parentsOf(client, ids, signal);
  return parents.ok ? ok(ids.filter((id) => parents.value.get(id) === null)) : parents;
}

/** Of the ids a delta removed from a folder, those deleted or binned since. */
export async function goneIds(
  client: GraphClient,
  ids: readonly string[],
  { binned }: Folders,
  signal: CancelSignal,
): AsyncResult<readonly MessageId[], MailProviderError> {
  const parents = await parentsOf(client, ids, signal);
  if (!parents.ok) return parents;
  return ok(
    ids
      .filter((id) => {
        const parent = parents.value.get(id);
        return parent === null || (parent !== undefined && binned.has(parent));
      })
      .map((id) => messageIdSchema.parse(id)),
  );
}
