import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { folderListSchema, folderSchema, GRAPH_BASE } from "./api.ts";
import type { GraphClient } from "./client.ts";
import { linkSchema } from "./cursor.ts";

// Gmail's list leaves out spam and trash too; drafts and the outbox hold no received mail.
const BINNED = ["junkemail", "deleteditems"] as const;
const LEFT_OUT = [...BINNED, "drafts", "outbox"] as const;
const LIST_QUERY = "$top=100&$select=id,childFolderCount,totalItemCount";

export interface Folders {
  /** Every folder to sync, the Inbox first. */
  readonly synced: readonly string[];
  readonly inbox: string | null;
  /** Junk, Deleted Items and what is inside them: mail there counts as trashed. */
  readonly binned: ReadonlySet<string>;
  /** The items the synced folders hold, which counts more than mail. */
  readonly total: number;
}

export async function wellKnownId(
  client: GraphClient,
  name: string,
  signal: CancelSignal,
): AsyncResult<string | null, MailProviderError> {
  const reply = await client.get({ url: `${GRAPH_BASE}/mailFolders/${name}?$select=id`, signal });
  if (!reply.ok) return reply;
  if (reply.value.status === 404) return ok(null);
  const folder = folderSchema.safeParse(reply.value.json);
  return folder.success ? ok(folder.data.id) : err(new ProviderFailed("Unexpected Graph folder"));
}

interface FolderList {
  readonly folders: readonly {
    readonly id: string;
    readonly childFolderCount: number;
    readonly totalItemCount: number;
  }[];
  readonly next: string | undefined;
}

async function folderList(
  client: GraphClient,
  url: string,
  signal: CancelSignal,
): AsyncResult<FolderList, MailProviderError> {
  const reply = await client.get({ url, signal });
  if (!reply.ok) return reply;
  const page = folderListSchema.safeParse(reply.value.json);
  if (!page.success) return err(new ProviderFailed("Unexpected Graph folder list"));
  const next = page.data["@odata.nextLink"];
  if (next !== undefined && !linkSchema.safeParse(next).success)
    return err(new ProviderFailed("Unexpected Graph folder link"));
  return ok({ folders: page.data.value, next });
}

const childrenOf = (id: string): string =>
  `${GRAPH_BASE}/mailFolders/${encodeURIComponent(id)}/childFolders?${LIST_QUERY}`;

/** The well-known folders that are not synced, and the Inbox. */
async function wellKnown(client: GraphClient, signal: CancelSignal) {
  const leftOut = new Set<string>();
  const binned = new Set<string>();
  for (const name of LEFT_OUT) {
    const id = await wellKnownId(client, name, signal);
    if (!id.ok) return id;
    if (id.value === null) continue;
    leftOut.add(id.value);
    if ((BINNED as readonly string[]).includes(name)) binned.add(id.value);
  }
  const inbox = await wellKnownId(client, "inbox", signal);
  return inbox.ok ? ok({ leftOut, binned, inbox: inbox.value }) : inbox;
}

/** A left-out folder leaves its children out of the sync too. */
export async function mailFolders(
  client: GraphClient,
  signal: CancelSignal,
): AsyncResult<Folders, MailProviderError> {
  const named = await wellKnown(client, signal);
  if (!named.ok) return named;
  const { leftOut, binned, inbox } = named.value;
  const synced: string[] = [];
  let total = 0;
  const pending = [{ url: `${GRAPH_BASE}/mailFolders?${LIST_QUERY}`, inBin: false }];
  /** Files one folder as binned, synced or skipped, and queues what is inside it. */
  const visit = (folder: FolderList["folders"][number], parentBinned: boolean) => {
    const inBin = parentBinned || binned.has(folder.id);
    if (inBin) binned.add(folder.id);
    else if (leftOut.has(folder.id)) return;
    else {
      synced.push(folder.id);
      total += folder.totalItemCount;
    }
    if (folder.childFolderCount > 0) pending.push({ url: childrenOf(folder.id), inBin });
  };
  for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
    const list = await folderList(client, at.url, signal);
    if (!list.ok) return list;
    for (const folder of list.value.folders) visit(folder, at.inBin);
    if (list.value.next !== undefined) pending.push({ url: list.value.next, inBin: at.inBin });
  }
  synced.sort((a, b) => Number(b === inbox) - Number(a === inbox));
  return ok({ synced, inbox, binned, total });
}
