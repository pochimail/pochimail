import type { Fetch, FetchInit, FetchResponse } from "@pochimail/net/egress/http-client";
import {
  attachmentData,
  type FakeGmailFile,
  fullParts,
  metadataParts,
} from "./fake-gmail-files.ts";
import { listReply } from "./fake-gmail-list.ts";
import { project, reply } from "./fake-gmail-reply.ts";

export type { FakeGmailFile };

export interface FakeGmailMessage {
  readonly id: string;
  readonly threadId: string;
  readonly receivedAt: string;
  readonly from: string;
  readonly to: readonly string[];
  readonly subject: string;
  readonly snippet: string;
  readonly hasListUnsubscribe: boolean;
  readonly opened: boolean;
}

export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly body: unknown;
}

interface Refusal {
  readonly status: number;
  readonly reason?: string;
}

interface Stored {
  readonly message: FakeGmailMessage;
  readonly labels: Set<string>;
  readonly files: FakeGmailFile[];
  readonly seq: number;
}

const PREFIX = "/gmail/v1/users/me/";

export interface FakeGmailServer {
  readonly fetch: Fetch;
  add(message: FakeGmailMessage): void;
  attach(id: string, file: FakeGmailFile): void;
  labelsOf(id: string): readonly string[];
  markRead(id: string): void;
  star(id: string, label?: "STARRED" | "IMPORTANT"): void;
  /** What the user does in Gmail itself, outside the app. */
  relabel(id: string, add: readonly string[], remove: readonly string[]): void;
  /** Deletes for good, as emptying the Trash does. */
  purge(id: string): void;
  failNext(status: number, options?: { times?: number; skip?: number; retryAfter?: string }): void;
  expireHistory(): void;
  /** Refuses the requests the rule names, each time, with Google's reason code. */
  refuseWhen(rule: ((request: RecordedRequest) => Refusal | undefined) | undefined): void;
  acceptOnly(token: string): void;
  requests(): readonly RecordedRequest[];
}

export function createFakeGmailServer(): FakeGmailServer {
  const messages = new Map<string, Stored>();
  const history: {
    id: number;
    type: "messageAdded" | "messageDeleted" | "labelAdded" | "labelRemoved";
    messageId: string;
  }[] = [];
  const labels = new Map<string, string>([
    ["INBOX", "INBOX"],
    ["UNREAD", "UNREAD"],
    ["TRASH", "TRASH"],
  ]);
  let historyId = 1000;
  let oldestKept = 0;
  let seq = 0;
  let attachmentReads = 0;
  let token: string | null = null;
  let fault: { status: number; times: number; skip: number; retryAfter?: string } | null = null;
  let refusing: ((request: RecordedRequest) => Refusal | undefined) | undefined;
  const log: RecordedRequest[] = [];

  const relabel = (s: Stored, add: readonly string[], remove: readonly string[]) => {
    for (const l of remove)
      if (s.labels.delete(l))
        history.push({ id: ++historyId, type: "labelRemoved", messageId: s.message.id });
    for (const l of add)
      if (!s.labels.has(l)) {
        s.labels.add(l);
        history.push({ id: ++historyId, type: "labelAdded", messageId: s.message.id });
      }
  };

  const render = (s: Stored, query: URLSearchParams): Record<string, unknown> => {
    const wanted = new Set(query.getAll("metadataHeaders").map((h) => h.toLowerCase()));
    const all: [string, string][] = [
      ["From", s.message.from],
      ["To", s.message.to.join(", ")],
      ["Subject", s.message.subject],
      ...(s.message.hasListUnsubscribe
        ? ([
            ["List-Unsubscribe", "<mailto:unsub@example.com>, <https://unsub.example.com/u/1>"],
            ["List-Unsubscribe-Post", "List-Unsubscribe=One-Click"],
          ] as [string, string][])
        : []),
    ];
    const headers = all
      .filter(([name]) => query.get("format") !== "metadata" || wanted.has(name.toLowerCase()))
      .map(([name, value]) => ({ name, value }));
    const payload =
      query.get("format") === "full"
        ? {
            headers,
            ...fullParts(s.message.id, s.files, ++attachmentReads),
          }
        : { headers, ...metadataParts(s.files) };
    return {
      id: s.message.id,
      threadId: s.message.threadId,
      labelIds: [...s.labels],
      snippet: s.message.snippet,
      sizeEstimate: 1000,
      internalDate: String(Date.parse(s.message.receivedAt)),
      payload,
    };
  };

  const route = (
    method: string,
    path: string,
    query: URLSearchParams,
    body: unknown,
  ): FetchResponse => {
    if (method === "GET" && path === "profile")
      return reply(200, { emailAddress: "owner@example.com", historyId: String(historyId) });
    if (method === "GET" && path === "messages") return listReply(messages.values(), query);
    if (method === "GET" && path === "history") {
      if (Number(query.get("startHistoryId")) < oldestKept)
        return reply(404, { error: { code: 404, message: "Requested entity was not found." } });
      const after = Number(query.get("startHistoryId"));
      const wanted = new Set(query.getAll("historyTypes"));
      const entries = history.filter((h) => h.id > after && wanted.has(h.type));
      const key = {
        messageAdded: "messagesAdded",
        messageDeleted: "messagesDeleted",
        labelAdded: "labelsAdded",
        labelRemoved: "labelsRemoved",
      } as const;
      return reply(200, {
        history: entries.map((h) => ({
          id: String(h.id),
          [key[h.type]]: [{ message: { id: h.messageId } }],
        })),
        historyId: String(historyId),
      });
    }
    if (method === "POST" && path === "messages/batchModify") {
      const input = body as { ids: string[]; addLabelIds: string[]; removeLabelIds: string[] };
      if (input.ids.length > 1000)
        return reply(400, { error: { code: 400, message: "Too many ids" } });
      for (const id of input.ids) {
        const s = messages.get(id);
        if (s === undefined) continue;
        relabel(s, input.addLabelIds, input.removeLabelIds);
      }
      return reply(204, null);
    }
    const file = /^messages\/([^/]+)\/attachments\/([^/]+)$/.exec(path);
    if (file !== null && method === "GET") {
      const data = attachmentData(
        messages.get(decodeURIComponent(file[1] ?? ""))?.files,
        decodeURIComponent(file[2] ?? ""),
      );
      return data === undefined
        ? reply(404, { error: { code: 404, message: "Not Found" } })
        : reply(200, data);
    }
    const one = /^messages\/([^/]+)(?:\/(trash|untrash))?$/.exec(path);
    if (one !== null) {
      const stored = messages.get(decodeURIComponent(one[1] ?? ""));
      if (stored === undefined) return reply(404, { error: { code: 404, message: "Not Found" } });
      if (method === "POST" && one[2] === "trash") {
        relabel(stored, ["TRASH"], ["INBOX"]);
        return reply(200, { id: stored.message.id, labelIds: [...stored.labels] });
      }
      if (method === "POST" && one[2] === "untrash") {
        relabel(stored, ["INBOX"], ["TRASH"]);
        return reply(200, { id: stored.message.id, labelIds: [...stored.labels] });
      }
      const fields = query.get("fields");
      if (method === "GET")
        return reply(200, project(render(stored, query), fields?.includes("(") ? null : fields));
    }
    if (method === "GET" && path === "labels")
      return reply(200, { labels: [...labels].map(([name, id]) => ({ id, name })) });
    if (method === "POST" && path === "labels") {
      const name = (body as { name: string }).name;
      const id = `Label_${labels.size + 1}`;
      labels.set(name, id);
      return reply(200, { id, name });
    }
    return reply(404, { error: { code: 404, message: "Not Found" } });
  };

  const fetch: Fetch = async (rawUrl: string, init: FetchInit) => {
    const url = new URL(rawUrl);
    const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : url.pathname;
    const body = init.body === undefined ? undefined : (JSON.parse(init.body) as unknown);
    const request = { method: init.method ?? "GET", path, query: url.searchParams, body };
    log.push(request);
    const refusal = refusing?.(request);
    if (refusal !== undefined)
      return reply(refusal.status, {
        error: { code: refusal.status, errors: [{ reason: refusal.reason ?? "backendError" }] },
      });
    if (fault !== null && fault.skip > 0) fault.skip -= 1;
    else if (fault !== null && fault.times > 0) {
      fault.times -= 1;
      return reply(
        fault.status,
        {
          error: {
            code: fault.status,
            errors: [{ reason: fault.status === 403 ? "rateLimitExceeded" : "failed" }],
          },
        },
        fault.retryAfter === undefined ? {} : { "retry-after": fault.retryAfter },
      );
    }
    const auth = init.headers?.authorization ?? init.headers?.Authorization;
    if (token !== null && auth !== `Bearer ${token}`) return reply(401, { error: { code: 401 } });
    return route(init.method ?? "GET", path, url.searchParams, body);
  };

  return {
    fetch,
    add(message) {
      const labelSet = new Set(["INBOX"]);
      if (!message.opened) labelSet.add("UNREAD");
      messages.set(message.id, { message, labels: labelSet, files: [], seq: ++seq });
      history.push({ id: ++historyId, type: "messageAdded", messageId: message.id });
    },
    attach(id, file) {
      messages.get(id)?.files.push(file);
    },
    labelsOf: (id) => [...(messages.get(id)?.labels ?? [])],
    markRead(id) {
      const s = messages.get(id);
      if (s) relabel(s, [], ["UNREAD"]);
    },
    star(id, label = "STARRED") {
      const s = messages.get(id);
      if (s === undefined) throw new Error(`no fake message ${id}`);
      relabel(s, [label], []);
    },
    failNext(status, options = {}) {
      fault = {
        status,
        times: options.times ?? 1,
        skip: options.skip ?? 0,
        ...(options.retryAfter === undefined ? {} : { retryAfter: options.retryAfter }),
      };
    },
    relabel(id, add, remove) {
      const s = messages.get(id);
      if (s === undefined) throw new Error(`no fake message ${id}`);
      relabel(s, add, remove);
    },
    purge(id) {
      if (messages.delete(id))
        history.push({ id: ++historyId, type: "messageDeleted", messageId: id });
    },
    expireHistory() {
      historyId += 1;
      oldestKept = historyId;
    },
    refuseWhen(rule) {
      refusing = rule;
    },
    acceptOnly(value) {
      token = value;
    },
    requests: () => log,
  };
}
