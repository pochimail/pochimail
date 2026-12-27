import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { folderListSchema, folderSchema, GRAPH_BASE } from "./api.ts";
import type { GraphClient } from "./client.ts";
import { linkSchema } from "./cursor.ts";

// Gmail's list leaves out spam and trash too; drafts and the outbox hold no received mail.
const LEFT_OUT = ["junkemail", "deleteditems", "drafts", "outbox"] as const;
const LIST_QUERY = "$top=100&$select=id,childFolderCount";

async function wellKnownId(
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
  readonly folders: readonly { readonly id: string; readonly childFolderCount: number }[];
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

/** Every folder to sync, the Inbox first. A left-out folder leaves its children out too. */
export async function syncedFolders(
  client: GraphClient,
  signal: CancelSignal,
): AsyncResult<readonly string[], MailProviderError> {
  const leftOut = new Set<string>();
  for (const name of LEFT_OUT) {
    const id = await wellKnownId(client, name, signal);
    if (!id.ok) return id;
    if (id.value !== null) leftOut.add(id.value);
  }
  const inbox = await wellKnownId(client, "inbox", signal);
  if (!inbox.ok) return inbox;
  const found: string[] = [];
  const pending = [`${GRAPH_BASE}/mailFolders?${LIST_QUERY}`];
  for (let url = pending.pop(); url !== undefined; url = pending.pop()) {
    const list = await folderList(client, url, signal);
    if (!list.ok) return list;
    const kept = list.value.folders.filter((folder) => !leftOut.has(folder.id));
    found.push(...kept.map((folder) => folder.id));
    pending.push(...kept.filter((f) => f.childFolderCount > 0).map((f) => childrenOf(f.id)));
    if (list.value.next !== undefined) pending.push(list.value.next);
  }
  return ok(found.sort((a, b) => Number(b === inbox.value) - Number(a === inbox.value)));
}
