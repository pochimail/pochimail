import type { Fetch, FetchInit } from "@pochimail/net/egress/http-client";
import { createFakeClock, type FakeClock } from "./fake-clock.ts";
import { reply } from "./fake-gmail-reply.ts";

/** A provider's published limits, written from its quota page and not from the app's allowance. */
export interface FakeLimits {
  readonly limit: number;
  readonly windowMs: number;
  /** Requests it serves at a time. */
  readonly atOnce: number;
  costOf(url: URL, init: FetchInit): number;
  /** The status of a request past the allowance; too many at a time is always 429. */
  readonly overStatus: number;
}

/** Gmail publishes no number of parallel requests, only the 429: five is this fake's. */
export const GMAIL_LIMITS: FakeLimits = {
  limit: 6_000,
  windowMs: 60_000,
  atOnce: 5,
  overStatus: 403,
  costOf: (url, init) => {
    const path = url.pathname.replace("/gmail/v1/users/me/", "");
    if (path.includes("/attachments/")) return 20;
    if (path === "messages") return 5;
    if (path === "messages/batchModify") return 50;
    if (path.endsWith("/trash")) return 20;
    if (path.endsWith("/untrash")) return 5;
    if (path === "history") return 2;
    if (path === "labels") return init.method === "POST" ? 5 : 1;
    if (path === "profile") return 1;
    return url.searchParams.get("format") === "full" ? 60 : 20;
  },
};

export const GRAPH_LIMITS: FakeLimits = {
  limit: 10_000,
  windowMs: 600_000,
  atOnce: 4,
  overStatus: 429,
  costOf: (url, init) =>
    url.pathname.endsWith("/$batch")
      ? (JSON.parse(init.body ?? "{}") as { requests: unknown[] }).requests.length
      : 1,
};

export interface FakeQuota {
  readonly fetch: Fetch;
  /** How many requests it turned away for the allowance, and for being too many at a time. */
  refused(): { readonly overLimit: number; readonly overAtOnce: number };
}

/** Puts the limits in front of a fake server. */
export function createFakeQuota(
  inner: Fetch,
  limits: FakeLimits,
  clock: FakeClock = createFakeClock(),
): FakeQuota {
  let spent: { at: number; cost: number }[] = [];
  let running = 0;
  const refused = { overLimit: 0, overAtOnce: 0 };
  const refuse = (why: keyof typeof refused, status: number) => {
    refused[why] += 1;
    return reply(status, { error: { code: status, errors: [{ reason: "rateLimitExceeded" }] } });
  };
  return {
    refused: () => ({ ...refused }),
    fetch: async (rawUrl, init) => {
      if (running >= limits.atOnce) return refuse("overAtOnce", 429);
      const at = clock.now().getTime();
      spent = spent.filter((entry) => entry.at > at - limits.windowMs);
      const cost = limits.costOf(new URL(rawUrl), init);
      const total = spent.reduce((sum, entry) => sum + entry.cost, cost);
      if (total > limits.limit) return refuse("overLimit", limits.overStatus);
      spent.push({ at, cost });
      running += 1;
      try {
        // Answers on a later turn, so requests sent together overlap.
        await new Promise((resolve) => setImmediate(resolve));
        return await inner(rawUrl, init);
      } finally {
        running -= 1;
      }
    },
  };
}
