import type { AccountId, MessageId, ThreadId, TopicId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { IncomingMessage } from "../model/message.ts";
import type { MailboxUnitOfWork } from "../ports/unit-of-work.ts";

export const WS_A = "ws-a" as WorkspaceId;
export const ACCOUNT_1 = "acc-1" as AccountId;

export const makeIncoming = (n: number, over: Partial<IncomingMessage> = {}): IncomingMessage => ({
  schemaVersion: 1,
  id: `msg-${n}` as MessageId,
  workspaceId: WS_A,
  accountId: ACCOUNT_1,
  threadId: `thr-${n}` as ThreadId,
  from: `sender${n}@example.com`,
  to: ["owner@example.com"],
  subject: `Subject ${n}`,
  snippet: `Snippet ${n}`,
  receivedAt: new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString(),
  hasListUnsubscribe: false,
  opened: false,
  topicIds: [] as TopicId[],
  ...over,
});

export function mailboxRepositoryContract(make: () => { uow: MailboxUnitOfWork }): void {
  const put = async (uow: MailboxUnitOfWork, messages: IncomingMessage[]) => {
    const r = await uow.run(async (tx) => tx.repositories.messages.upsertMany(messages));
    expect(r.ok).toBe(true);
  };
  describe("Mailbox repository contract", () => {
    it("upserting the same message again changes nothing and keeps its label (guards lost classification on re-sync)", async () => {
      const { uow } = make();
      await put(uow, [makeIncoming(1)]);
      const label = "newsletter";
      unwrap(
        await uow.run(async (tx) =>
          tx.repositories.messages.setCategory(WS_A, makeIncoming(1).id, label),
        ),
      );
      await put(uow, [makeIncoming(1)]);
      expect(unwrap(await uow.reads.messages.get(WS_A, makeIncoming(1).id)).category).toBe(label);
    });
    it("topics set by classification survive a re-sync and are replaced on the next set (guards lost topics on every scan)", async () => {
      const { uow } = make();
      const id = makeIncoming(1).id;
      const topics = ["top_1" as TopicId, "top_2" as TopicId];
      await put(uow, [makeIncoming(1)]);
      unwrap(await uow.run(async (tx) => tx.repositories.messages.setTopics(WS_A, id, topics)));
      await put(uow, [makeIncoming(1)]);
      expect(unwrap(await uow.reads.messages.get(WS_A, id)).topicIds).toEqual(topics);
      unwrap(await uow.run(async (tx) => tx.repositories.messages.setTopics(WS_A, id, [])));
      expect(unwrap(await uow.reads.messages.get(WS_A, id)).topicIds).toEqual([]);
    });
    it("countByTopic counts each topic once per email, only for the selected accounts (guards counts leaking across accounts or a topic counted twice)", async () => {
      const { uow } = make();
      const other = "acc-2" as AccountId;
      await put(uow, [makeIncoming(1), makeIncoming(2), makeIncoming(3, { accountId: other })]);
      const [t1, t2] = ["top_1" as TopicId, "top_2" as TopicId];
      for (const [n, topics] of [
        [1, [t1, t2]],
        [2, [t1]],
        [3, [t1]],
      ] as const)
        unwrap(
          await uow.run(async (tx) =>
            tx.repositories.messages.setTopics(WS_A, makeIncoming(n).id, topics),
          ),
        );
      expect(unwrap(await uow.reads.messages.countByTopic(WS_A, [ACCOUNT_1]))).toEqual({
        top_1: 2,
        top_2: 1,
      });
      expect(unwrap(await uow.reads.messages.countByTopic(WS_A, []))).toEqual({});
    });
    it("the ingest sequence only grows on a first insert (guards 'stored since' missing late mail)", async () => {
      const { uow } = make();
      await put(uow, [makeIncoming(2), makeIncoming(1)]);
      const after = unwrap(await uow.reads.messages.latestSequence(WS_A, ACCOUNT_1));
      await put(uow, [makeIncoming(1, { subject: "edited" })]);
      expect(unwrap(await uow.reads.messages.latestSequence(WS_A, ACCOUNT_1))).toBe(after);
      await put(uow, [makeIncoming(3)]);
      expect(unwrap(await uow.reads.messages.latestSequence(WS_A, ACCOUNT_1))).toBe(after + 1);
    });
    it("never returns another workspace's message (guards cross-workspace leaks)", async () => {
      const { uow } = make();
      await put(uow, [makeIncoming(1)]);
      const other = await uow.reads.messages.get("ws-b" as WorkspaceId, makeIncoming(1).id);
      expect(other.ok).toBe(false);
    });
    it("reads the sender and account of many messages at once, leaving out unknown ids (guards a move credited to the wrong sender)", async () => {
      const { uow } = make();
      const many = Array.from({ length: 450 }, (_, i) => makeIncoming(i + 1));
      await put(uow, many);
      const ids = [...many.map((m) => m.id), "gone" as MessageId];
      const found = unwrap(await uow.reads.messages.listSenderKeys(WS_A, ids));
      expect(found.map((f) => f.id).sort()).toEqual(many.map((m) => m.id).sort());
      const one = unwrap(await uow.reads.messages.get(WS_A, makeIncoming(7).id));
      expect(found.find((f) => f.id === one.id)).toEqual({
        id: one.id,
        accountId: ACCOUNT_1,
        senderHash: one.senderHash,
      });
      expect(unwrap(await uow.reads.messages.listSenderKeys("ws-b" as WorkspaceId, ids))).toEqual(
        [],
      );
    });
    it("ofMessage tells whether the owner sent a message and gives the sender's stats, by what ingest stored (guards a lost sender once the address is dropped)", async () => {
      const { uow } = make();
      const owner = "owner@example.com";
      await put(uow, [
        makeIncoming(1, { from: "boss@example.com" }),
        makeIncoming(2, { from: owner }),
      ]);
      unwrap(
        await uow.run(async (tx) =>
          tx.repositories.senders.upsert({
            schemaVersion: 1,
            workspaceId: WS_A,
            accountId: ACCOUNT_1,
            address: "boss@example.com",
            messageCount: 1,
            openedCount: 0,
            repliedCount: 4,
            lastMessageAt: "2026-01-01T00:00:00.000Z",
          }),
        ),
      );
      const theirs = unwrap(await uow.reads.senders.ofMessage(WS_A, makeIncoming(1).id, owner));
      expect([theirs.fromOwner, theirs.stats?.repliedCount]).toEqual([false, 4]);
      const mine = unwrap(await uow.reads.senders.ofMessage(WS_A, makeIncoming(2).id, owner));
      expect(mine.fromOwner).toBe(true);
      expect((await uow.reads.senders.ofMessage(WS_A, makeIncoming(9).id, owner)).ok).toBe(false);
    });
    it("counts a reply from the owner's later mail in a thread, once, and never takes it back (guards an answered sender cleaned up)", async () => {
      const { uow } = make();
      const owner = "owner@example.com";
      const at = (n: number, from: string, threadId: string) =>
        makeIncoming(n, {
          from,
          threadId: threadId as never,
          receivedAt: `2026-01-0${n}T00:00:00.000Z`,
        });
      const answered = at(1, "boss@example.com", "t-a");
      const after = at(3, "late@example.com", "t-a");
      const alone = at(4, "shop@example.com", "t-b");
      await put(uow, [answered, at(2, owner, "t-a"), after, alone]);
      for (const { from } of [answered, after, alone])
        unwrap(
          await uow.run(async (tx) =>
            tx.repositories.senders.upsert({
              schemaVersion: 1,
              workspaceId: WS_A,
              accountId: ACCOUNT_1,
              address: from,
              messageCount: 1,
              openedCount: 0,
              repliedCount: 0,
              lastMessageAt: "2026-01-04T00:00:00.000Z",
            }),
          ),
        );
      const count = async () =>
        unwrap(await uow.run((tx) => tx.repositories.senders.countReplies(WS_A, ACCOUNT_1, owner)));
      const replies = async (n: number) =>
        unwrap(await uow.reads.senders.ofMessage(WS_A, makeIncoming(n).id, owner)).stats
          ?.repliedCount;

      expect(await count()).toBe(1);
      expect([await replies(1), await replies(3), await replies(4)]).toEqual([1, 0, 0]);
      // The owner's mail leaves the thread, as when it is moved away: the reply stays known.
      await put(uow, [at(2, owner, "t-c")]);
      expect(await count()).toBe(0);
      expect(await replies(1)).toBe(1);
    });
    it("ofMessage matches the owner whatever the case of From or of the owner address (guards a false needs-reply on the owner's own mail)", async () => {
      const { uow } = make();
      await put(uow, [
        makeIncoming(1, { from: "Owner@Example.COM" }),
        makeIncoming(2, { from: "owner@example.com" }),
        makeIncoming(3, { from: "Boss@Example.COM" }),
      ]);
      const fromOwner = async (n: number, owner: string) =>
        unwrap(await uow.reads.senders.ofMessage(WS_A, makeIncoming(n).id, owner)).fromOwner;
      expect(await fromOwner(1, "owner@example.com")).toBe(true);
      expect(await fromOwner(2, "OWNER@example.com")).toBe(true);
      expect(await fromOwner(3, "owner@example.com")).toBe(false);
    });
    it("pages newest first and ends with a null cursor (guards skipped or repeated rows)", async () => {
      const { uow } = make();
      await put(uow, [makeIncoming(1), makeIncoming(2), makeIncoming(3)]);
      const first = unwrap(
        await uow.reads.messages.query(WS_A, { accountId: ACCOUNT_1, limit: 2 }),
      );
      expect(first.items.map((m) => m.id)).toEqual(["msg-3", "msg-2"]);
      const cursor = first.nextCursor ?? undefined;
      const rest = unwrap(
        await uow.reads.messages.query(WS_A, {
          accountId: ACCOUNT_1,
          limit: 2,
          ...(cursor ? { cursor } : {}),
        }),
      );
      expect(rest.items.map((m) => m.id)).toEqual(["msg-1"]);
      expect(rest.nextCursor).toBeNull();
    });
    it("writes where mail is and names the stored mail no listing held (guards mail trashed or deleted elsewhere still offered)", async () => {
      const { uow } = make();
      await put(
        uow,
        [1, 2, 3, 4].map((n) => makeIncoming(n)),
      );
      const ids = [1, 2, 3, 4].map((n) => makeIncoming(n).id);
      const [inbox, archived, trashed, gone] = ids as [MessageId, MessageId, MessageId, MessageId];
      const unlisted = unwrap(
        await uow.run((tx) =>
          tx.repositories.messages.applyMailboxState(
            WS_A,
            ACCOUNT_1,
            { inbox: [inbox], kept: [inbox, archived], trash: [trashed] },
            [],
          ),
        ),
      );
      expect(unlisted).toEqual([gone]);
      unwrap(await uow.run((tx) => tx.repositories.messages.markTrashed(WS_A, ACCOUNT_1, [gone])));
      const read = async (id: MessageId) => unwrap(await uow.reads.messages.get(WS_A, id));
      expect(await read(inbox)).toMatchObject({ outOfInbox: false, trashed: false });
      expect(await read(archived)).toMatchObject({ outOfInbox: true, trashed: false });
      expect((await read(trashed)).trashed).toBe(true);
      expect((await read(gone)).trashed).toBe(true);
      const binned = unwrap(await uow.reads.messages.listTrashedIds(WS_A, ACCOUNT_1));
      expect([...binned].sort()).toEqual([trashed, gone].sort());
      const restore = { inbox: [trashed], kept: [trashed, gone], trash: [] };
      unwrap(
        await uow.run((tx) =>
          tx.repositories.messages.applyMailboxState(WS_A, ACCOUNT_1, restore, [trashed]),
        ),
      );
      expect((await read(trashed)).trashed).toBe(false);
      expect((await read(gone)).trashed).toBe(true);
    });

    it("a cursor is null until set, then returned per scope (guards restarting a backfill)", async () => {
      const { uow } = make();
      expect(await uow.reads.cursors.get(WS_A, ACCOUNT_1, "inbox")).toEqual(ok(null));
      unwrap(
        await uow.run(async (tx) =>
          tx.repositories.cursors.set(WS_A, ACCOUNT_1, { scope: "inbox", token: "5" }),
        ),
      );
      expect(unwrap(await uow.reads.cursors.get(WS_A, ACCOUNT_1, "inbox"))).toEqual({
        scope: "inbox",
        token: "5",
      });
      expect(await uow.reads.cursors.get(WS_A, ACCOUNT_1, "sent")).toEqual(ok(null));
    });
  });
}
