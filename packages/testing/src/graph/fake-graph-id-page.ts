import type { FetchResponse } from "@pochimail/net/egress/http-client";
import { reply } from "../fake-gmail-reply.ts";

/** One `$top` page of ids, with the next link Graph gives while more are left. */
export function idPage(url: URL, ids: readonly string[]): FetchResponse {
  const start = Number(url.searchParams.get("$skiptoken") ?? 0);
  const end = start + Number(url.searchParams.get("$top") ?? 10);
  const next = new URL(url);
  next.searchParams.set("$skiptoken", String(end));
  return reply(200, {
    value: ids.slice(start, end).map((id) => ({ id })),
    ...(end < ids.length ? { "@odata.nextLink": next.toString() } : {}),
  });
}
