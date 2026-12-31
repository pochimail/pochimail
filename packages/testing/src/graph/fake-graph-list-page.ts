import type { FetchResponse } from "@pochimail/net/egress/http-client";
import { reply } from "../fake-gmail-reply.ts";

/** One `$top` page of items, with the next link Graph gives while more are left. */
export function listPage(url: URL, items: readonly { readonly id: string }[]): FetchResponse {
  const start = Number(url.searchParams.get("$skiptoken") ?? 0);
  const end = start + Number(url.searchParams.get("$top") ?? 10);
  const next = new URL(url);
  next.searchParams.set("$skiptoken", String(end));
  return reply(200, {
    value: items.slice(start, end),
    ...(end < items.length ? { "@odata.nextLink": next.toString() } : {}),
  });
}

interface Flagged {
  readonly id: string;
  readonly flag: { readonly flagStatus: string };
}

/** The flag listing, with the server's `$filter` or without it. */
export function flagPage(
  url: URL,
  messages: readonly Flagged[],
  refuseFilter = false,
): FetchResponse {
  const filtered = url.searchParams.has("$filter");
  if (filtered && refuseFilter) return reply(400, { error: { code: "ErrorInvalidProperty" } });
  const listed = messages.filter((m) => !filtered || m.flag.flagStatus === "flagged");
  return listPage(
    url,
    listed.map(({ id, flag }) => ({ id, flag })),
  );
}

interface Searched {
  readonly message: {
    readonly id: string;
    readonly subject: string;
    readonly from: string;
    readonly receivedAt: string;
  };
}

// Only the queries the adapter sends: one quoted `subject:` or `from:`, optionally up to a day.
export function searchPage(
  url: URL,
  messages: readonly Searched[],
  refuseDated = false,
): FetchResponse {
  const [, field, term = "", before] =
    /^"(subject|from):(.*?)(?: AND received<=(.*))?"$/.exec(
      url.searchParams.get("$search") ?? "",
    ) ?? [];
  if (before !== undefined && refuseDated) return reply(400, { error: { code: "BadRequest" } });
  // Like Graph: newest first, and never more than 1,000.
  const found = messages
    .filter((s) => s.message[field === "from" ? "from" : "subject"].toLowerCase().includes(term))
    .filter((s) => before === undefined || s.message.receivedAt.slice(0, 10) <= before)
    .sort((a, b) => Date.parse(b.message.receivedAt) - Date.parse(a.message.receivedAt))
    .slice(0, 1000);
  return listPage(
    url,
    found.map((s) => ({ id: s.message.id })),
  );
}
