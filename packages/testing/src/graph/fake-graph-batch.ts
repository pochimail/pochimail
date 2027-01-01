import type { FetchResponse } from "@pochimail/net/egress/http-client";
import { reply } from "../fake-gmail-reply.ts";

interface SubRequest {
  readonly id: string;
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: { readonly destinationId?: string; readonly categories?: string[] };
}

interface Mailbox<Found extends { categories: readonly string[] }> {
  find(id: string): Found | undefined;
  render(found: Found, fields: string | null): object;
  move(id: string, folder: string): boolean;
}

/** `$batch` as Microsoft Graph documents it: each request has its own status, in any order. */
export function createFakeGraphBatch<Found extends { categories: readonly string[] }>(
  mailbox: Mailbox<Found>,
) {
  const throttled = new Map<string, { times: number; retryAfter?: string }>();
  const broken = new Set<string>();
  const batches: SubRequest[][] = [];
  let changes = 0;

  const item = (sub: SubRequest) => {
    const url = new URL(`https://graph.microsoft.com/v1.0${sub.url}`);
    const [, key = "", moving] = /\/messages\/([^/]+)(\/move)?$/.exec(url.pathname) ?? [];
    const id = decodeURIComponent(key);
    const throttle = throttled.get(id);
    if (throttle !== undefined && throttle.times > 0) {
      throttle.times -= 1;
      const retry = throttle.retryAfter;
      const headers: Record<string, string> = retry === undefined ? {} : { "Retry-After": retry };
      return { id: sub.id, status: 429, headers };
    }
    if (broken.has(id)) return { id: sub.id, status: 500 };
    const found = mailbox.find(id);
    if (found === undefined) return { id: sub.id, status: 404 };
    if (sub.method === "POST" && moving !== undefined) {
      if (!mailbox.move(id, sub.body?.destinationId ?? "")) return { id: sub.id, status: 404 };
      changes += 1;
      return { id: sub.id, status: 201, body: { id } };
    }
    if (sub.method === "PATCH") {
      changes += 1;
      found.categories = sub.body?.categories ?? found.categories;
      return { id: sub.id, status: 200, body: { id } };
    }
    if (sub.method !== "GET") return { id: sub.id, status: 405 };
    const body = mailbox.render(found, url.searchParams.get("$select"));
    return { id: sub.id, status: 200, body };
  };

  return {
    answer(body: string): FetchResponse {
      const { requests } = JSON.parse(body) as { requests: SubRequest[] };
      if (requests.length > 20) return reply(400, { error: { code: "BadRequest" } });
      batches.push(requests);
      // Graph does not promise the order of the requests.
      return reply(200, { responses: requests.map(item).reverse() });
    },
    throttle(id: string, times: number, retryAfter?: string) {
      throttled.set(id, { times, ...(retryAfter === undefined ? {} : { retryAfter }) });
    },
    failItems(ids: readonly string[]) {
      broken.clear();
      for (const id of ids) broken.add(id);
    },
    batches: (): readonly (readonly SubRequest[])[] => batches,
    changes: () => changes,
  };
}
