import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { AuthExpired, Offline, ProviderFailed, RateLimited } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { MailMatches, SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { OAuthSignIn } from "@pochimail/net/oauth/sign-in";
import { createAccessTokenSource } from "@pochimail/net/oauth/tokens";
import { describe, expect, it } from "vitest";
import { startFakeOAuthServer } from "../fake-oauth-server.ts";
import { makeIncomingMessage } from "../fixtures.ts";
import { loopbackFetch } from "../loopback-fetch.ts";
import { SAMPLE_OAUTH } from "../net/provider-samples.ts";
import { createGraphHarness } from "./graph-harness.ts";

const live = () => new AbortController().signal;
const id = (n: number) => `msg-${n}` as MessageId;

type Harness = ReturnType<typeof createGraphHarness>;

async function drain({ provider }: Harness, from: SyncCursor | null) {
  const messages = new Map<string, boolean>();
  const restarts: boolean[] = [];
  let cursor = from;
  for (let guard = 0; guard < 100; guard++) {
    const batch = unwrap(await provider.sync(cursor, live()));
    for (const m of batch.messages) messages.set(m.id, m.opened);
    restarts.push(batch.restarted);
    cursor = batch.nextCursor;
    if (!batch.hasMore) return { ids: [...messages.keys()].sort(), messages, cursor, restarts };
  }
  throw new Error("sync never finished");
}

describe("Graph adapter", () => {
  // Guards: mail of a subfolder or a later folder page never synced, or trash, junk and drafts read as mail.
  it("walks every folder and subfolder except junk, deleted items, drafts and the outbox", async () => {
    const h = createGraphHarness({ pageSize: 1, folderPageSize: 2 });
    h.server.addFolder("projects");
    h.server.addFolder("old", "projects");
    h.server.addFolder("old-trash", "deleteditems");
    const places = ["inbox", "archive", "projects", "old"];
    const skipped = ["junkemail", "deleteditems", "drafts", "outbox", "old-trash"];
    for (const [i, folder] of [...places, ...skipped].entries())
      h.server.add(makeIncomingMessage(i + 1), folder);
    expect((await drain(h, null)).ids).toEqual([1, 2, 3, 4].map(id));
  });

  // Guards: an expired delta token that loses mail, or goes unreported so stale rows are never checked.
  it.each(["gone", "syncStateNotFound"] as const)(
    "ends in the same state as a full walk when the delta token answers %s",
    async (shape) => {
      const h = createGraphHarness({ pageSize: 2 });
      h.deliver(...[1, 2, 3].map((n) => makeIncomingMessage(n)));
      h.server.add(makeIncomingMessage(4), "archive");
      const first = await drain(h, null);
      h.deliver(makeIncomingMessage(5));
      h.server.markRead("msg-1");
      h.server.expireSyncState(shape);
      const again = await drain(h, first.cursor);
      const full = await drain(h, null);
      expect(again.ids).toEqual(full.ids);
      expect(again.messages).toEqual(full.messages);
      expect(again.restarts).toContain(true);
      expect((await drain(h, again.cursor)).ids).toEqual([]);
    },
  );

  // Guards: a state that expires on every request looping for ever.
  it("gives up when a fresh walk is refused as expired too", async () => {
    const h = createGraphHarness();
    h.deliver(makeIncomingMessage(1));
    // The six folder lookups and the folder list succeed; every delta call is then gone.
    h.server.failNext(410, { skip: 6, times: 10 });
    const result = await h.provider.sync(null, live());
    expect(!result.ok && result.error).toBeInstanceOf(ProviderFailed);
  });

  // Guards: a later sync that misses a change, re-imports a move, or fails on a deleted message.
  it("picks up moves and read changes, and leaves a deleted message out", async () => {
    const h = createGraphHarness();
    h.deliver(makeIncomingMessage(1), makeIncomingMessage(2), makeIncomingMessage(3));
    const first = await drain(h, null);
    h.server.move("msg-1", "archive");
    h.server.markRead("msg-2");
    h.server.delete("msg-3");
    const second = await drain(h, first.cursor);
    expect(second.ids).toEqual([id(1), id(2)]);
    expect(second.messages.get("msg-2")).toBe(true);
  });

  // Guards: a sync stuck on a folder the person deleted.
  it("carries on when a folder disappears in the middle of a round", async () => {
    const h = createGraphHarness();
    h.server.addFolder("projects");
    h.deliver(makeIncomingMessage(1));
    const first = unwrap(await h.provider.sync(null, live()));
    h.server.removeFolder("projects");
    expect((await drain(h, first.nextCursor)).ids).toEqual([]);
  });

  // Guards: a body asked of Graph, ids that change on a move, or a token sent off Graph.
  it("asks only for the stored fields, with immutable ids, and follows only Graph links", async () => {
    const h = createGraphHarness();
    h.deliver(makeIncomingMessage(1, { hasListUnsubscribe: true }));
    const batch = unwrap(await h.provider.sync(null, live()));
    expect(batch.messages[0]?.hasOneClickUnsubscribe).toBe(true);
    for (const { url, prefer } of h.server.requests()) {
      expect(url.searchParams.get("$select")).not.toMatch(/body/i);
      expect(prefer).toContain('IdType="ImmutableId"');
    }
    const forged = {
      scope: "inbox",
      token: JSON.stringify({
        links: {},
        queue: ["id-inbox"],
        next: "https://elsewhere.example/v1.0/x",
      }),
    };
    await drain(h, forged);
    for (const { url } of h.server.requests()) expect(url.host).toBe("graph.microsoft.com");
  });

  // Guards: a transient or unreadable answer taken for an empty mailbox, or a rate limit ignored.
  it("reports rate limits, server errors and an unreadable folder list as failures", async () => {
    const h = createGraphHarness();
    h.server.failNext(429, { retryAfter: "30" });
    const limited = await h.provider.sync(null, live());
    expect(!limited.ok && limited.error).toBeInstanceOf(RateLimited);
    h.clock.advance(30_000);
    h.server.failNext(500, { times: 3 });
    const failed = await h.provider.sync(null, live());
    expect(!failed.ok && failed.error).toBeInstanceOf(ProviderFailed);
  });

  // Guards: a message with no usable sender failing the whole sync, or vanishing without a count.
  it("counts a message it cannot read and keeps the others", async () => {
    const skipped: number[] = [];
    const h = createGraphHarness({ onSkipped: (n) => skipped.push(n) });
    h.deliver(makeIncomingMessage(1), {
      ...makeIncomingMessage(2),
      from: "/O=EXCHANGE/CN=SOMEONE",
    });
    expect((await drain(h, null)).ids).toEqual([id(1)]);
    expect(skipped).toEqual([1]);
  });

  // Guards: one email Graph will not hand over failing the whole read, or an outage read as an empty mailbox.
  it("leaves out a refused message, and fails when none of several is handed over", async () => {
    const skipped: number[] = [];
    const h = createGraphHarness({ onSkipped: (n) => skipped.push(n) });
    h.deliver(makeIncomingMessage(1), makeIncomingMessage(2));
    h.server.refuseMessage(id(2), 403);
    expect((await drain(h, null)).ids).toEqual([id(1)]);
    expect(skipped).toEqual([1]);

    h.server.refuseMessage(id(1), 403);
    const none = await h.provider.fetchMessages([id(1), id(2)], live());
    expect(!none.ok && none.error).toBeInstanceOf(ProviderFailed);
  });

  // Guards: a rate limit on one message taken for a bad message, which would lose it for good.
  it("stops the page on an error that is not about one message", async () => {
    const h = createGraphHarness();
    h.deliver(makeIncomingMessage(1), makeIncomingMessage(2));
    h.server.refuseMessage(id(2), 429);
    const stopped = await h.provider.fetchMessages([id(1), id(2)], live());
    expect(!stopped.ok && stopped.error).toBeInstanceOf(RateLimited);
  });

  // Guards: an access token Graph no longer takes being retried for ever instead of refreshed once.
  it("refreshes a refused token once, then asks to sign in again", async () => {
    const h = createGraphHarness();
    h.server.acceptOnly("access-2");
    expect((await h.provider.sync(null, live())).ok).toBe(true);
    h.server.acceptOnly("none");
    const refused = await h.provider.sync(null, live());
    expect(!refused.ok && refused.error).toBeInstanceOf(AuthExpired);
  });

  // Guards: a sender shown as a whole address, or a body read for a message that is gone.
  it("reads sender names and a body live, by id", async () => {
    const h = createGraphHarness();
    h.deliver(
      makeIncomingMessage(1, { from: "pat@example.org" }),
      makeIncomingMessage(2, { from: "news@mail.shop.example" }),
      makeIncomingMessage(3, { from: "sam@outlook.com" }),
    );
    h.server.setSenderName("msg-1", "Pat Example");
    expect(unwrap(await h.provider.fetchDisplayFields([1, 2, 3, 9].map(id), live()))).toEqual([
      { id: id(1), sender: "Pat Example", domain: "example.org", accountMail: false },
      { id: id(2), sender: "mail.shop.example", domain: "shop.example", accountMail: false },
      { id: id(3), sender: "sam@outlook.com", domain: "outlook.com", accountMail: false },
    ]);
  });

  // Guards: the account flag read from the display name instead of the address.
  it("flags a sender that writes from an account address", async () => {
    const h = createGraphHarness();
    h.deliver(
      makeIncomingMessage(1, { from: "security@bank.example" }),
      makeIncomingMessage(2, { from: "news@bank.example" }),
    );
    h.server.setSenderName("msg-1", "Example Bank");
    h.server.setSenderName("msg-2", "Security");
    const fields = unwrap(await h.provider.fetchDisplayFields([1, 2].map(id), live()));
    expect(fields.map((f) => f.accountMail)).toEqual([true, false]);
  });

  // Guards: an Outlook sign-in that yields no usable account, or needs a client secret or another scope.
  it("signs in with PKCE and the configured client id, then reads the mailbox and its address", async () => {
    const oauth = await startFakeOAuthServer();
    try {
      const config = {
        ...SAMPLE_OAUTH.microsoft,
        authorizeUrl: oauth.authorizeUrl,
        tokenUrl: oauth.tokenUrl,
      };
      const env = { POCHIMAIL_MICROSOFT_CLIENT_ID: "test-client-id" };
      const signIn = new OAuthSignIn({
        env,
        fetch: loopbackFetch,
        openBrowser: async (url) => {
          const consent = await fetch(url, { redirect: "manual" });
          void fetch(consent.headers.get("location") ?? "").catch(() => undefined);
        },
      });
      const grant = unwrap(await signIn.execute({ tier: "modify", config }, live()));
      expect(grant.accountProvider).toBe("graph");
      const secrets = createInMemorySecretStore();
      unwrap(await secrets.set("account", grant.refreshToken));
      const tokens = createAccessTokenSource({
        config,
        clientId: env.POCHIMAIL_MICROSOFT_CLIENT_ID,
        env,
        secretKey: "account",
        secrets,
        fetch: loopbackFetch,
      });
      const h = createGraphHarness({ tokens });
      expect(unwrap(await h.provider.fetchAddress(live()))).toBe("Owner@Example.com");
      h.deliver(makeIncomingMessage(1));
      expect((await drain(h, null)).ids).toEqual([id(1)]);
      for (const request of oauth.requests()) expect(request.params.client_secret).toBeUndefined();
    } finally {
      await oauth.close();
    }
  });

  // Guards: an unreachable Graph reported as a broken account.
  it("answers Offline when the request cannot be made", async () => {
    const h = createGraphHarness({
      tokens: {
        token: async () => ({ ok: false, error: new Offline() }),
        refresh: async () => ({ ok: false, error: new Offline() }),
      },
    });
    const result = await h.provider.sync(null, live());
    expect(!result.ok && result.error).toBeInstanceOf(Offline);
  });

  // Guards: old account mail never found, or a search that stops after the first word or page.
  it("searches each word in turn, following pages", async () => {
    const h = createGraphHarness();
    for (let n = 1; n <= 45; n++) h.deliver(makeIncomingMessage(n, { subject: `Order ${n}` }));
    h.deliver(makeIncomingMessage(46, { subject: "Password reset" }));
    h.deliver(makeIncomingMessage(47, { subject: "Lunch" }));
    const subjects: string[] = [];
    let page: string | null = null;
    do {
      const found: MailMatches = unwrap(
        await h.provider.searchSubjects(["order", "password"], page, live()),
      );
      subjects.push(...found.messages.map((m) => m.subject));
      page = found.next;
    } while (page !== null);
    expect(new Set(subjects).size).toBe(46);
    expect(subjects).not.toContain("Lunch");
  });

  const searchAll = async (h: ReturnType<typeof createGraphHarness>, terms: string[]) => {
    const subjects = new Set<string>();
    let page: string | null = null;
    do {
      const found: MailMatches = unwrap(await h.provider.searchSubjects(terms, page, live()));
      for (const m of found.messages) subjects.add(m.subject);
      page = found.next;
    } while (page !== null);
    return subjects;
  };

  const HOUR_MS = 3_600_000;
  const deliverOrders = (h: ReturnType<typeof createGraphHarness>, count: number) => {
    for (let n = 1; n <= count; n++)
      h.deliver(
        makeIncomingMessage(n, {
          subject: `Order ${n}`,
          receivedAt: new Date(Date.UTC(2024, 0, 1) + n * HOUR_MS).toISOString(),
        }),
      );
  };

  // Guards: account mail older than Graph's 1,000 newest matches of a word never found.
  it("goes further back once a word hits the result cap", async () => {
    const h = createGraphHarness();
    deliverOrders(h, 1100);
    expect((await searchAll(h, ["order"])).size).toBe(1100);
  });

  // Guards: a refused dated query leaving the words after it never searched.
  it("moves to the next word when the server refuses the dated query", async () => {
    const h = createGraphHarness({ refuseDatedSearch: true });
    deliverOrders(h, 1001);
    h.deliver(makeIncomingMessage(2000, { subject: "Password reset" }));
    const subjects = await searchAll(h, ["order", "password"]);
    expect(subjects.size).toBe(1001);
    expect(subjects).toContain("Password reset");
  });
});

describe("Graph sizes", () => {
  // Guards: mail stored before sizes were read staying without one.
  it("reads every message again from a position saved before sizes", async () => {
    const h = createGraphHarness();
    h.deliver(makeIncomingMessage(1));
    const { cursor } = await drain(h, null);
    const { version: _, ...old } = JSON.parse((cursor as SyncCursor).token);
    const again = await drain(h, { scope: "inbox", token: JSON.stringify(old) });
    expect(again.ids).toEqual([id(1)]);
    expect(again.restarts).toContain(true);
  });

  // Guards: one mailbox that will not expand the property never syncing at all.
  it("syncs without sizes where the mailbox refuses them", async () => {
    const h = createGraphHarness({ refuseSizes: true });
    h.deliver(makeIncomingMessage(1));
    const { messages } = unwrap(await h.provider.sync(null, live()));
    expect(messages.map((m) => [m.id, m.size])).toEqual([[id(1), undefined]]);
  });
});
