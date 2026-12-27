// Guards: a backward system clock jump draining rate-limiter tokens and causing a spurious RateLimited cooldown.
import { AccountId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { createRateLimitedClient } from "./rate-limit.ts";

it("clamps negative clock skew when refilling tokens", async () => {
  let nowMs = 60_000;
  const client = createRateLimitedClient({
    inner: {
      request: async () => ok({ status: 200, ok: true, headers: {}, body: "{}" }),
    },
    clock: { now: () => new Date(nowMs) },
    random: () => 0,
    sleep: async () => true,
    buckets: { gmail: { capacity: 2, refillPerMinute: 60 } },
    maxBucketWaitMs: 0,
  });

  const account = { id: unwrap(AccountId("acc_1")), provider: "gmail" as const };
  expect(
    (await client.request({ url: "https://gmail.googleapis.com/", account, cost: 1 })).ok,
  ).toBe(true);
  // Step clock backward before the next request; the remaining token must still be available.
  nowMs = 0;
  expect(
    (await client.request({ url: "https://gmail.googleapis.com/", account, cost: 1 })).ok,
  ).toBe(true);
});
