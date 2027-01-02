// Guards: a POST or an archive without a press, a second POST, or a failed unsubscribe that is not said or not archived.

import type { Command } from "@pochimail/actions/model/action";
import { makeDerived } from "@pochimail/classification/testing/samples";
import { createGmailProvider } from "@pochimail/gmail/provider";
import { Offline } from "@pochimail/kernel/errors";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { createHostAllowlist } from "@pochimail/net/egress/allowlist";
import { createHttpClient } from "@pochimail/net/egress/http-client";
import {
  createOneClickUnsubscribe,
  type OneClickPost,
} from "@pochimail/net/egress/one-click-unsubscribe";
import { MAIL_HOSTS } from "@pochimail/providers/registry";
import { createFakeGmailServer } from "@pochimail/testing/fake-gmail-server";
import { makeIncomingMessage } from "@pochimail/testing/fixtures";
import { afterEach, describe, expect, it } from "vitest";
import { makeAdapters, open } from "#worker/test-support/cleanup-ipc-harness.ts";

const SENDER = "weekly@news.test";
const MAILS = 30;
const TOKEN = { token: "access", expiresAt: "2099-01-01T00:00:00.000Z", scopes: [] };
const closers: (() => void)[] = [];

afterEach(() => {
  for (const close of closers.splice(0)) close();
});

const world = async (oneClick = true) => {
  const { adapters, timer } = await makeAdapters();
  const { uow, workspaceId, clock } = adapters;
  const accountId = unwrap(await uow.reads.accounts.list(workspaceId))[0]?.id as AccountId;
  const server = createFakeGmailServer();
  const posts: string[] = [];
  const reply = { send: async (): Promise<{ status: number }> => ({ status: 200 }) };
  const post: OneClickPost = async (url, _address, _body, signal) => {
    posts.push(url.href);
    signal.throwIfAborted();
    return Promise.race([
      reply.send(),
      new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () => reject(signal.reason)),
      ),
    ]);
  };
  const gmail = createGmailProvider({
    workspaceId,
    accountId,
    http: {
      ...createHttpClient({ allowlist: createHostAllowlist(MAIL_HOSTS), fetch: server.fetch }),
      perMinute: 60,
    },
    tokens: {
      token: async () => ok(TOKEN),
      refresh: async () => ok(TOKEN),
    },
    address: "owner@example.test",
    unsubscribe: createOneClickUnsubscribe({
      post,
      resolve: async () => ["93.184.216.34"],
      timeoutMs: 20,
    }),
  });
  const applied: Command[] = [];
  const net = { offline: false };
  const ids = Array.from({ length: MAILS }, (_, i) => `asked-${i + 1}` as MessageId);
  unwrap(
    await uow.run(async (tx) => {
      const { messages, derived } = tx.repositories;
      for (const [i, id] of ids.entries()) {
        const at = new Date(clock.now().getTime() - (i + 1) * 60_000).toISOString();
        const message = makeIncomingMessage(i + 1, {
          id,
          workspaceId,
          accountId,
          from: SENDER,
          opened: false,
          savedCount: 0,
          hasListUnsubscribe: true,
          hasOneClickUnsubscribe: oneClick,
          receivedAt: at,
        });
        unwrap(await messages.upsertMany([message]));
        unwrap(await messages.setCategory(workspaceId, id, "newsletter"));
        unwrap(
          await derived.save(
            makeDerived(i + 1, {
              workspaceId,
              accountId,
              messageId: id,
              category: "newsletter",
              confidence: 0.95,
            }),
          ),
        );
        server.add({
          id,
          threadId: `thread-${id}`,
          receivedAt: at,
          from: SENDER,
          to: [],
          subject: "",
          snippet: "",
          hasListUnsubscribe: true,
          opened: false,
        });
      }
      return ok(undefined);
    }),
  );
  const session = open({
    ...adapters,
    providerFor: (account) => ({
      ...adapters.providerFor(account),
      applyCommands: async (commands, signal) => {
        applied.push(...commands);
        return net.offline
          ? { ok: false, error: new Offline() }
          : gmail.applyCommands(commands, signal);
      },
    }),
  });
  closers.push(session.close);
  const { client, app } = session;
  const ask = () => client.call("overview.ask", {});
  const press = async () => {
    const question = await ask();
    if (question === null) throw new Error("nothing asked");
    const { accountId, senderHash } = question;
    return client.call("cleanup.acceptSender", { accountId, senderHash });
  };
  const accepted = async () => {
    const saved = unwrap(await adapters.settings.get(workspaceId));
    return saved.senders.map((sender) => sender.mode) ?? [];
  };
  const inInbox = () => ids.filter((id) => server.labelsOf(id).includes("INBOX"));
  const writes = async (n: number, afterMs: number) => {
    const id = `asked-${n}` as MessageId;
    const at = new Date(clock.now().getTime() + afterMs).toISOString();
    const message = makeIncomingMessage(n, {
      id,
      workspaceId,
      accountId,
      from: SENDER,
      opened: false,
      savedCount: 0,
      receivedAt: at,
    });
    unwrap(
      await uow.run(async (tx) => {
        const { messages, derived } = tx.repositories;
        unwrap(await messages.upsertMany([message]));
        unwrap(await messages.setCategory(workspaceId, id, "newsletter"));
        const category = "newsletter" as const;
        const found = { workspaceId, accountId, messageId: id, category, confidence: 0.95 };
        unwrap(await derived.save(makeDerived(n, found)));
        return ok(undefined);
      }),
    );
    ids.push(id);
    const common = { threadId: `thread-${id}`, receivedAt: at, from: SENDER, to: [] };
    server.add({
      id,
      ...common,
      subject: "",
      snippet: "",
      opened: false,
      hasListUnsubscribe: true,
    });
  };
  const followed = async () => (await client.call("cleanup.followedSenders", {})).senders;
  const nextDay = async () => {
    timer.advance(86_400_000);
    await app.idle();
  };
  return {
    nextDay,
    writes,
    followed,
    ask,
    press,
    accepted,
    inInbox,
    posts,
    applied,
    reply,
    net,
    server,
    client,
    app,
    accountId,
  };
};

describe("Pochi asks and the user presses, over IPC", () => {
  it("does nothing until the press: a scan and the question send no command and no POST", async () => {
    const h = await world();
    await h.client.call("scan.start", { accountId: h.accountId });
    await h.app.idle();

    expect(await h.ask()).toMatchObject({
      domain: "news.test",
      emails: MAILS,
      canUnsubscribe: true,
    });
    expect([h.applied, h.posts, await h.accepted()]).toEqual([[], [], []]);
  });

  it("one press posts once, archives exactly that sender, logs both and never posts again", async () => {
    const h = await world();
    const question = await h.ask();

    expect(await h.press()).toMatchObject({ status: "unsubscribed", emails: MAILS });

    expect(h.posts).toEqual(["https://unsub.example.com/u/1"]);
    expect(h.inInbox()).toEqual([]);
    expect(h.applied.map((command) => [command.kind, command.messageIds.length])).toEqual([
      ["unsubscribe", 1],
      ["archive", MAILS],
    ]);
    const { entries } = await h.client.call("activity.list", {});
    expect(entries.map((entry) => entry.kind)).toEqual(
      expect.arrayContaining(["unsubscribe", "archive"]),
    );
    expect(await h.accepted()).toEqual(["watch"]);
    const again = { accountId: h.accountId, senderHash: question?.senderHash ?? "" };
    expect(await h.client.call("cleanup.acceptSender", again)).toEqual({
      status: "gone",
      emails: 0,
    });
    expect(h.posts).toHaveLength(1);
  });

  it.each([
    ["a 500", async () => ({ status: 500 })],
    ["a redirect", async () => ({ status: 302 })],
    ["a timeout", () => new Promise<never>(() => {})],
  ])(
    "says it failed after %s, archives anyway and keeps the sender in archive",
    async (_, send) => {
      const h = await world();
      h.reply.send = send;

      expect(await h.press()).toMatchObject({ status: "failed", emails: MAILS });

      expect(h.posts).toHaveLength(1);
      expect(h.inInbox()).toEqual([]);
      expect(await h.accepted()).toEqual(["failed"]);
    },
  );

  it("archives a sender with no one-click way, without a POST", async () => {
    const h = await world(false);

    expect(await h.ask()).toMatchObject({ canUnsubscribe: false });
    expect(await h.press()).toMatchObject({ status: "archived", emails: MAILS });

    expect([h.posts, h.inInbox(), await h.accepted()]).toEqual([[], [], ["archive"]]);
  });

  it("changes nothing when offline, so the question can be answered later", async () => {
    const h = await world();
    h.net.offline = true;

    expect(await h.press()).toEqual({ status: "offline", emails: 0 });

    expect([h.posts, await h.accepted()]).toEqual([[], []]);
    expect(h.inInbox()).toHaveLength(MAILS);
    h.net.offline = false;
    expect(await h.press()).toMatchObject({ status: "unsubscribed", emails: MAILS });
    expect(h.inInbox()).toEqual([]);
  });

  it("stops asking about a sender the user keeps", async () => {
    const h = await world();
    const question = await h.ask();

    await h.client.call("cleanup.keep", {
      accountId: h.accountId,
      messageIds: [question?.messageId ?? ""],
    });

    expect((await h.ask())?.domain).not.toBe("news.test");
    expect(h.posts).toEqual([]);
  });

  it("asks about a sender again once Keep is removed from it", async () => {
    const h = await world();
    const question = await h.ask();
    await h.client.call("cleanup.keep", {
      accountId: h.accountId,
      messageIds: [question?.messageId ?? ""],
    });

    await h.client.call("cleanup.unkeep", { accountId: h.accountId, senderKey: "d:news.test" });

    expect(await h.ask()).toMatchObject({ domain: "news.test", emails: MAILS });
  });

  it("after a press and an undo, neither asks again nor archives the same mail again", async () => {
    const h = await world(false);
    const { batchId = "" } = await h.press();
    await h.client.call("cleanup.undo", { batchId });
    await h.writes(MAILS + 1, 60_000);

    await h.nextDay();

    expect((await h.ask())?.domain).not.toBe("news.test");
    expect(h.inInbox()).toHaveLength(MAILS);
    expect(h.inInbox()).not.toContain(`asked-${MAILS + 1}`);
  });

  it.each([
    ["has no one-click way", false, 200, "noUnsubscribe"],
    ["could not be unsubscribed", true, 500, "failed"],
  ])("lists a sender that %s, saying why", async (_, oneClick, status, reason) => {
    const h = await world(oneClick);
    h.reply.send = async () => ({ status });
    await h.press();

    expect(await h.followed()).toMatchObject([{ domain: "news.test", reason, justStarted: false }]);
  });

  it("lists an unsubscribed sender only once it still writes, and Stop keeps it", async () => {
    const h = await world();
    await h.press();
    expect(await h.followed()).toEqual([]);
    await h.writes(MAILS + 1, 6 * 86_400_000);

    const [sender] = await h.followed();
    expect(sender).toMatchObject({ reason: "stillWrites", justStarted: true });
    const { accountId = "", senderHash = "" } = sender ?? {};
    expect(await h.client.call("cleanup.stopSender", { accountId, senderHash })).toEqual({
      stopped: true,
    });
    await h.nextDay();

    expect([await h.followed(), await h.accepted()]).toEqual([[], []]);
    expect((await h.ask())?.domain).not.toBe("news.test");
    expect(h.inInbox()).toEqual([`asked-${MAILS + 1}`]);
  });
});
