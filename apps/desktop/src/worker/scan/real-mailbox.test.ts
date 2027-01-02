// Guards: a first read that a real Gmail account cannot get through, or that fails without saying why.

import { gmail } from "@pochimail/providers/registry";
import { afterEach, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  startRuntimeHarness,
} from "#test-support/accounts-runtime-harness.ts";

afterEach(closeHarnesses);

const ADDRESS = "person@example.test";
const SIGN_IN_ONLY = ["openid", "https://www.googleapis.com/auth/userinfo.email"];
// The read waits on real retry delays.
const TIMEOUT_MS = 40_000;
const done = { timeout: 30_000 };

const start = () => startRuntimeHarness();

/** 240 messages over five pages, some with headers missing or no usable sender. */
const variedMailbox = (server: ReturnType<Awaited<ReturnType<typeof start>>["mailbox"]>) => {
  for (let n = 1; n <= 240; n += 1)
    server.add({
      id: `m${n}`,
      threadId: `t${Math.ceil(n / 3)}`,
      receivedAt: new Date(Date.UTC(2026, 0, 1) + n * 3_600_000).toISOString(),
      from: n % 60 === 0 ? "" : `"Sender ${n % 17}" <news${n % 17}@shop.example>`,
      to: n % 9 === 0 ? [] : [ADDRESS],
      subject: n % 7 === 0 ? "" : `Order ${n} — réservation 予約 ${"x".repeat(n % 5)}`,
      snippet: "",
      hasListUnsubscribe: n % 4 === 0,
      opened: n % 2 === 0,
    });
};

const one = (id: string) => `messages/${id}`;

it(
  "reads a large mailbox through broken messages, passing server errors and throttles",
  async () => {
    const h = await start();
    const server = h.mailbox(ADDRESS);
    variedMailbox(server);
    const attempts = new Map<string, number>();
    server.refuseWhen(({ path }) => {
      const seen = (attempts.get(path) ?? 0) + 1;
      attempts.set(path, seen);
      if (path === one("m11") || path === one("m150")) return { status: 403 };
      if (path === one("m77")) return { status: 400, reason: "failedPrecondition" };
      if (path === one("m33") && seen === 1) return { status: 502 };
      if (path === one("m90") && seen === 1) return { status: 403, reason: "rateLimitExceeded" };
      if (path === "messages" && seen === 2) return { status: 500 };
      return undefined;
    });

    const accountId = await h.connect(ADDRESS);

    await eventually(() => expect(h.events.some((e) => e.type === "ScanCompleted")).toBe(true));
    await h.idle();
    // Left out: four messages with no sender and three Gmail refused for good.
    expect(await h.client.call("overview.get", { accountId })).toMatchObject({ scanned: 233 });
    expect(h.events.some((e) => e.type === "ScanFailed")).toBe(false);
  },
  TIMEOUT_MS,
);

it(
  "says why a refused read stopped, logs codes only, and starts again where it was",
  async () => {
    const h = await start();
    const server = h.mailbox(ADDRESS);
    variedMailbox(server);
    server.refuseWhen(({ path, query }) =>
      path === "messages" && query.get("pageToken") !== null
        ? { status: 400, reason: "failedPrecondition" }
        : undefined,
    );
    const accountId = await h.connect(ADDRESS);
    await eventually(() =>
      expect(h.events).toContainEqual(
        expect.objectContaining({ type: "ScanFailed", reason: "provider-failed" }),
      ),
    );
    const failure = h.logs.find((line) => line.includes("scan failed"));
    expect(failure).toContain("Gmail answered 400 failedPrecondition");
    expect(failure).not.toMatch(/shop\.example|Order|person@/);

    server.refuseWhen(undefined);
    const before = server.requests().length;
    await h.client.call("scan.start", { accountId });
    await eventually(() => expect(h.events.some((e) => e.type === "ScanCompleted")).toBe(true));
    const firstList = server
      .requests()
      .slice(before)
      .find((request) => request.path === "messages");
    expect(firstList?.query.get("pageToken")).not.toBeNull();
  },
  TIMEOUT_MS,
);

it(
  "starts again by itself once the provider's wait is over",
  async () => {
    const h = await start();
    const server = h.mailbox(ADDRESS);
    server.add({
      id: "m1",
      threadId: "t1",
      receivedAt: "2026-01-01T00:00:00.000Z",
      from: "news@shop.example",
      to: [ADDRESS],
      subject: "",
      snippet: "",
      hasListUnsubscribe: false,
      opened: false,
    });
    server.failNext(429, { retryAfter: "1" });
    await h.connect(ADDRESS);
    await eventually(() =>
      expect(h.events).toContainEqual(
        expect.objectContaining({ type: "ScanFailed", reason: "rate-limited" }),
      ),
    );
    await expect.poll(() => h.events.some((e) => e.type === "ScanCompleted"), done).toBe(true);
  },
  TIMEOUT_MS,
);

it("does not ask for a new sign-in when the provider's API is off", async () => {
  const h = await start();
  h.mailbox(ADDRESS).refuseWhen(() => ({ status: 403, reason: "accessNotConfigured" }));

  await h.connect(ADDRESS);

  await eventually(() =>
    expect(h.events).toContainEqual(
      expect.objectContaining({ type: "ScanFailed", reason: "provider-failed" }),
    ),
  );
  await h.idle();
  expect(h.events.some((e) => e.type === "NeedsReauth")).toBe(false);
  expect((await h.client.call("app.state")).needsReauth).toEqual([]);
});

it("does not connect an account whose mail access was left out, and takes the sign-in back", async () => {
  const h = await start();
  h.oauth.grantOnly(SIGN_IN_ONLY);
  h.oauth.signInAs(ADDRESS);

  const outcome = await h.client.call("accounts.connect", { provider: "gmail" });

  expect(outcome).toEqual({ status: "failed", reason: "mail-access" });
  expect(await h.client.call("accounts.list")).toEqual([]);
  expect(h.oauth.requests().some((request) => request.path === "/revoke")).toBe(true);
});

it("asks an account connected without mail access to sign in again, and says why", async () => {
  const h = await start();
  const accountId = await h.connect(ADDRESS);
  await h.idle();
  // What an earlier release stored for a person who left the box unticked.
  h.sql(
    "UPDATE account SET granted_scopes = ? WHERE id = ?",
    JSON.stringify(SIGN_IN_ONLY),
    accountId,
  );

  const { needsReauth } = await h.client.call("app.state");
  expect(needsReauth).toEqual([{ accountId, provider: gmail.accountName, reason: "mail-access" }]);

  h.mailbox(ADDRESS).refuseWhen(() => ({ status: 403, reason: "insufficientPermissions" }));
  await h.client.call("scan.start", { accountId });
  await eventually(() =>
    expect(h.events).toContainEqual(
      expect.objectContaining({ type: "NeedsReauth", reason: "mail-access" }),
    ),
  );

  h.mailbox(ADDRESS).refuseWhen(undefined);
  await h.client.call("accounts.reconnect", { accountId });
  expect((await h.client.call("app.state")).needsReauth).toEqual([]);
});
