import type { Fetch, FetchResponse } from "@pochimail/net/egress/http-client";
import { reply } from "../fake-gmail-reply.ts";
import { type FakeGraphAttachment, fakeAttachments, select } from "./fake-graph-attachments.ts";
import { createFakeGraphBatch } from "./fake-graph-batch.ts";
import { flagPage, listPage, searchPage } from "./fake-graph-list-page.ts";

export interface FakeGraphMessage {
  readonly id: string;
  readonly threadId: string;
  readonly receivedAt: string;
  readonly from: string;
  readonly to: readonly string[];
  readonly subject: string;
  readonly snippet: string;
  readonly hasListUnsubscribe: boolean;
  readonly opened: boolean;
  readonly hasAttachments?: boolean;
}

export interface GraphRequest {
  readonly url: URL;
  readonly method: string;
  readonly prefer: string;
}

interface Stored {
  readonly message: FakeGraphMessage;
  folder: string;
  opened: boolean;
  senderName: string;
  seq: number;
  categories: readonly string[];
  files: FakeGraphAttachment[];
  flagged?: boolean;
}

interface Folder {
  readonly id: string;
  readonly parent: string | null;
}

const ROOT = "https://graph.microsoft.com";
const PREFIX = "/v1.0/me";
const WELL_KNOWN = ["inbox", "archive", "deleteditems", "junkemail", "drafts", "outbox"];

export type ExpiredShape = "gone" | "syncStateNotFound";

/** Replies shaped as Microsoft Graph documents them; no mailbox was recorded to make it. */
export function createFakeGraphServer(
  options: {
    folderPageSize?: number;
    attachmentPageSize?: number;
    refuseDatedSearch?: boolean;
    refuseFlagFilter?: boolean;
    /** A mailbox that will not expand the size property. */
    refuseSizes?: boolean;
    /** Whose mailbox it is. */
    owner?: string;
  } = {},
) {
  const folders: Folder[] = WELL_KNOWN.map((name) => ({ id: `id-${name}`, parent: null }));
  const messages = new Map<string, Stored>();
  const removed: { folder: string; id: string; seq: number }[] = [];
  const log: GraphRequest[] = [];
  let seq = 0;
  let expired: { before: number; shape: ExpiredShape } | null = null;
  let token: string | null = null;
  const refused = new Map<string, number>();
  let fault: { status: number; times: number; skip: number; retryAfter?: string } | null = null;

  const stored = (id: string): Stored => {
    const found = messages.get(id);
    if (found === undefined) throw new Error(`no fake message ${id}`);
    return found;
  };

  const recipient = (address: string, name = "") => ({ emailAddress: { name, address } });

  const render = (s: Stored) => ({
    id: s.message.id,
    conversationId: s.message.threadId,
    parentFolderId: s.folder,
    receivedDateTime: s.message.receivedAt,
    webLink: `https://outlook.live.com/owa/?ItemID=${encodeURIComponent(s.message.id)}`,
    isRead: s.opened,
    flag: { flagStatus: s.flagged === true ? "flagged" : "notFlagged" },
    // Like Graph, inline attachments alone do not count.
    hasAttachments: s.message.hasAttachments ?? s.files.some((file) => !file.isInline),
    subject: s.message.subject,
    from: recipient(s.message.from, s.senderName),
    toRecipients: s.message.to.map((a) => recipient(a)),
    categories: s.categories,
    internetMessageHeaders: s.message.hasListUnsubscribe
      ? [
          { name: "List-Unsubscribe", value: "<https://unsub.example.com/u/1>" },
          { name: "List-Unsubscribe-Post", value: "List-Unsubscribe=One-Click" },
        ]
      : [],
  });

  const listFolders = (parent: string | null, url: URL): FetchResponse => {
    const all = folders.filter((f) => f.parent === parent);
    const start = Number(url.searchParams.get("$skip") ?? 0);
    const end = start + (options.folderPageSize ?? 100);
    const next = new URL(url);
    next.searchParams.set("$skip", String(end));
    return reply(200, {
      value: all.slice(start, end).map((f) => ({
        id: f.id,
        childFolderCount: folders.filter((c) => c.parent === f.id).length,
      })),
      ...(end < all.length ? { "@odata.nextLink": next.toString() } : {}),
    });
  };

  // A token holds the change number the round started from, and the one it stops at.
  const delta = (folder: string, url: URL, size: number): FetchResponse => {
    const skip = url.searchParams.get("$skiptoken");
    const done = url.searchParams.get("$deltatoken");
    const [since = 0, until = seq, offset = 0] = (skip ?? done ?? "").split("_").flatMap(Number);
    const from = skip === null ? Number(done ?? 0) : since;
    const to = skip === null ? seq : until;
    if (from > 0 && expired !== null && from < expired.before) {
      return expired.shape === "gone"
        ? reply(410, { error: { code: "resyncRequired" } })
        : reply(400, { error: { code: "syncStateNotFound" } });
    }
    const changed = [...messages.values()]
      .filter((s) => s.folder === folder && s.seq > from && s.seq <= to)
      .sort((a, b) => Date.parse(b.message.receivedAt) - Date.parse(a.message.receivedAt))
      .map((s): object => ({ id: s.message.id }));
    const gone =
      from === 0
        ? []
        : removed
            .filter((r) => r.folder === folder && r.seq > from && r.seq <= to)
            .map((r) => ({ id: r.id, "@removed": { reason: "deleted" } }));
    const all = [...changed, ...gone];
    const start = skip === null ? 0 : offset;
    const end = start + size;
    const base = `${ROOT}${url.pathname}`;
    return reply(200, {
      value: all.slice(start, end),
      ...(end < all.length
        ? { "@odata.nextLink": `${base}?$skiptoken=${from}_${to}_${end}` }
        : { "@odata.deltaLink": `${base}?$deltatoken=${to}` }),
    });
  };

  const folderId = (name: string) => (name.startsWith("id-") ? name : `id-${name}`);

  /** False where the folder does not exist. */
  const move = (id: string, folder: string): boolean => {
    const s = stored(id);
    if (!folders.some((f) => f.id === folderId(folder))) return false;
    removed.push({ folder: s.folder, id, seq: ++seq });
    s.folder = folderId(folder);
    s.seq = ++seq;
    return true;
  };

  const batch = createFakeGraphBatch({
    find: (id) => messages.get(id),
    render: (found, fields) => select(render(found), fields),
    move,
  });

  const route = (url: URL, prefer: string): FetchResponse => {
    const path = url.pathname.slice(PREFIX.length);
    const notFound = () => reply(404, { error: { code: "ErrorItemNotFound" } });
    if (path === "")
      return reply(200, { mail: options.owner ?? "Owner@Example.com", userPrincipalName: "" });
    if (path === "/mailFolders") return listFolders(null, url);
    if (path === "/messages")
      return url.searchParams.has("$search")
        ? searchPage(url, [...messages.values()], options.refuseDatedSearch)
        : flagPage(url, [...messages.values()].map(render), options.refuseFlagFilter);
    const one = /^\/mailFolders\/([^/]+)(\/childFolders|\/messages(?:\/delta)?)?$/.exec(path);
    if (one !== null) {
      const key = decodeURIComponent(one[1] ?? "");
      const folder = folders.find((f) => f.id === (WELL_KNOWN.includes(key) ? `id-${key}` : key));
      if (folder === undefined) return notFound();
      if (one[2] === "/childFolders") return listFolders(folder.id, url);
      if (one[2] === undefined) return reply(200, { id: folder.id });
      if (one[2] === "/messages")
        return listPage(
          url,
          [...messages.values()].filter((s) => s.folder === folder.id).map(render),
        );
      return delta(folder.id, url, Number(/odata\.maxpagesize=(\d+)/.exec(prefer)?.[1] ?? 10));
    }
    const [, key = "", listing, part] =
      /^\/messages\/([^/]+)(\/attachments(?:\/([^/]+))?)?$/.exec(path) ?? [];
    const message = messages.get(decodeURIComponent(key));
    if (message === undefined) return notFound();
    const refusal = refused.get(message.message.id);
    if (refusal !== undefined) return reply(refusal, { error: { code: "failed" } });
    if (listing !== undefined)
      return fakeAttachments(message.files, part, url, options.attachmentPageSize);
    const expand = url.searchParams.get("$expand");
    if (expand !== null && options.refuseSizes === true)
      return reply(400, { error: { code: "BadRequest" } });
    const size = expand?.includes("0x0E08") ? [{ id: "Integer 0xe08", value: "2048" }] : undefined;
    return reply(200, {
      ...select(render(message), url.searchParams.get("$select")),
      ...(size === undefined ? {} : { singleValueExtendedProperties: size }),
    });
  };

  const fetch: Fetch = async (rawUrl, init) => {
    const url = new URL(rawUrl);
    const prefer = init.headers?.prefer ?? "";
    log.push({ url, method: init.method ?? "GET", prefer });
    if (fault !== null && fault.skip > 0) fault.skip -= 1;
    else if (fault !== null && fault.times > 0) {
      fault.times -= 1;
      return reply(
        fault.status,
        { error: { code: "failed" } },
        fault.retryAfter === undefined ? {} : { "retry-after": fault.retryAfter },
      );
    }
    if (token !== null && init.headers?.authorization !== `Bearer ${token}`)
      return reply(401, { error: { code: "InvalidAuthenticationToken" } });
    if (url.pathname === "/v1.0/$batch" && init.method === "POST")
      return batch.answer(init.body ?? "");
    return route(url, prefer);
  };

  return {
    fetch,
    add(message: FakeGraphMessage, folder = "inbox") {
      messages.set(message.id, {
        message,
        folder: folderId(folder),
        opened: message.opened,
        senderName: "",
        seq: ++seq,
        categories: [],
        files: [],
      });
    },
    addFolder(id: string, parent: string | null = null) {
      folders.push({ id: `id-${id}`, parent: parent === null ? null : `id-${parent}` });
    },
    removeFolder(id: string) {
      folders.splice(
        folders.findIndex((f) => f.id === `id-${id}`),
        1,
      );
    },
    move,
    attach(id: string, file: FakeGraphAttachment) {
      stored(id).files.push(file);
    },
    throttle: batch.throttle,
    failItems: batch.failItems,
    batches: batch.batches,
    changes: batch.changes,
    folderOf: (id: string) => stored(id).folder.slice("id-".length),
    categoriesOf: (id: string) => stored(id).categories,
    setCategories(id: string, categories: readonly string[]) {
      stored(id).categories = categories;
    },
    delete(id: string) {
      removed.push({ folder: stored(id).folder, id, seq: ++seq });
      messages.delete(id);
    },
    star(id: string) {
      const s = stored(id);
      s.flagged = true;
      s.seq = ++seq;
    },
    markRead(id: string) {
      const s = stored(id);
      s.opened = true;
      s.seq = ++seq;
    },
    setSenderName(id: string, name: string) {
      stored(id).senderName = name;
    },
    expireSyncState(shape: ExpiredShape = "gone") {
      expired = { before: ++seq, shape };
    },
    failNext(status: number, opts: { times?: number; skip?: number; retryAfter?: string } = {}) {
      fault = {
        status,
        times: opts.times ?? 1,
        skip: opts.skip ?? 0,
        ...(opts.retryAfter === undefined ? {} : { retryAfter: opts.retryAfter }),
      };
    },
    /** Without a status, the message is handed over again. */
    refuseMessage(id: string, status?: number) {
      if (status === undefined) refused.delete(id);
      else refused.set(id, status);
    },
    acceptOnly(value: string) {
      token = value;
    },
    requests: (): readonly GraphRequest[] => log,
  };
}
