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
