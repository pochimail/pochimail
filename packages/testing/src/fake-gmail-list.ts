import type { FetchResponse } from "@pochimail/net/egress/http-client";
import { reply } from "./fake-gmail-reply.ts";

interface Listable {
  readonly message: {
    readonly id: string;
    readonly threadId: string;
    readonly receivedAt: string;
    readonly subject: string;
    readonly from: string;
  };
  readonly labels: ReadonlySet<string>;
  readonly seq: number;
}

// Only the queries the adapter sends: `{subject:"a" subject:"b"}`, `from:domain` and dates.
const matches = (q: string | null, message: Listable["message"]): boolean => {
  if (q === null) return true;
  const { subject, from } = message;
  const dates = [...q.matchAll(/(after|before):(\d+)/g)];
  const at = Date.parse(message.receivedAt) / 1000;
  if (dates.length > 0)
    return dates.every(([, side, second]) =>
      side === "after" ? at > Number(second) : at < Number(second),
    );
  if (q.startsWith("from:")) return from.toLowerCase().includes(q.slice("from:".length));
  return [...q.matchAll(/subject:"([^"]*)"/g)].some((m) =>
    subject.toLowerCase().includes(m[1] ?? ""),
  );
};

/** `messages.list`: newest first, spam and trash left out unless asked for. */
export function listReply(stored: Iterable<Listable>, query: URLSearchParams): FetchResponse {
  const max = Number(query.get("maxResults") ?? 100);
  const start = Number(query.get("pageToken") ?? 0);
  const listed = [...stored]
    .filter(
      (s) =>
        query.get("includeSpamTrash") === "true" ||
        !(s.labels.has("TRASH") || s.labels.has("SPAM")),
    )
    .filter((s) => query.getAll("labelIds").every((l) => s.labels.has(l)))
    .filter((s) => matches(query.get("q"), s.message))
    .sort(
      (a, b) =>
        Date.parse(b.message.receivedAt) - Date.parse(a.message.receivedAt) || b.seq - a.seq,
    );
  const page = listed.slice(start, start + max);
  const end = start + page.length;
  return reply(200, {
    ...(page.length === 0
      ? {}
      : { messages: page.map((s) => ({ id: s.message.id, threadId: s.message.threadId })) }),
    ...(end < listed.length ? { nextPageToken: String(end) } : {}),
  });
}
