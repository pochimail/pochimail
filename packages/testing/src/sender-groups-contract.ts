import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeActionLog, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const PROTECTING = ["needs-reply"];
const signal = (n: number, kind: string) => ({
  schemaVersion: 1 as const,
  workspaceId: WS_A,
  messageId: `msg-${n}` as MessageId,
  kind: kind as never,
  confidence: 0.9,
  detectedAt: "2026-01-01T00:00:00.000Z",
});

async function seed(h: H, split = false) {
  const from = (n: number) => {
    if (n === 4) return "b@b.test";
    if (n === 5) return "c@c.test";
    return split ? `a${n}@a.test` : "a@a.test";
  };
  await write(h, async (tx) => {
    await tx.repositories.messages.upsertMany(
      [1, 2, 3, 4, 5, 6].map((n) =>
        makeIncomingMessage(n, {
          from: from(n),
          ...(n <= 2 ? { size: 1_000 } : {}),
          ...(n === 3
            ? { suspicious: { confidence: 0.9, reasons: ["lookalike-domain"] } as never }
            : {}),
        }),
      ),
    );
    for (const n of [1, 2, 3, 4])
      await tx.repositories.messages.setCategory(WS_A, `msg-${n}` as MessageId, "newsletter");
    await tx.repositories.messages.setCategory(WS_A, "msg-6" as MessageId, "promotion");
    await tx.repositories.messages.setCategory(WS_A, "msg-5" as MessageId, "newsletter");
    const { makeDerived } = await import("@pochimail/classification/testing/samples");
    for (const n of [1, 2, 3, 4]) await tx.repositories.derived.save(makeDerived(n));
    await tx.repositories.derived.save(makeDerived(6, { category: "promotion" }));
    await tx.repositories.signals.replaceForMessages(
      WS_A,
      ["msg-2" as MessageId],
      [signal(2, "needs-reply")],
    );
  });
}

const query = {
  category: "newsletter",
  protectingSignals: PROTECTING,
  sort: "recent",
  limit: 10,
  offset: 0,
} as const;

const senderGroupChecks: readonly Check<H>[] = [
  // Guards: a review list that shows individual emails, counts mail with no decision, or loses a flag.
  check(
    "senderGroups gives one entry per sender of the type, newest first, counting only decided mail, with its flags",
    async (h) => {
      await seed(h);
      const groups = unwrap(await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, query));
      expect(
        groups.map((g) => [
          g.count,
          g.latestMessageId,
          g.size,
          g.suspicious,
          g.protecting,
          g.senders,
        ]),
      ).toEqual([
        [1, "msg-4", null, false, false, 1],
        [3, "msg-3", 2_000, true, true, 1],
      ]);
      expect(groups.map((g) => g.key)).toEqual(["d:b.test", "d:a.test"]);
      expect(groups[1]?.lastReceivedAt).toBe(makeIncomingMessage(3).receivedAt);
    },
  ),
  // Guards: one company listed once per address (the same sender shown three times), or a protected address splitting the row.
  check(
    "senderGroups gives one row per domain, even for several addresses and mixed protection",
    async (h) => {
      await seed(h, true);
      const groups = unwrap(await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, query));
      expect(groups.map((g) => [g.key, g.count, g.senders, g.protecting, g.senderHash])).toEqual([
        ["d:b.test", 1, 1, false, expect.any(String)],
        ["d:a.test", 3, 3, true, null],
      ]);
    },
  ),
  check(
    "senderGroups lists the senders of one domain, and the actions reach all of its mail",
    async (h) => {
      await seed(h);
      await write(h, async (tx) => {
        await tx.repositories.messages.upsertMany([
          makeIncomingMessage(7, { from: "z@news.a.test" }),
        ]);
        await tx.repositories.messages.setCategory(WS_A, "msg-7" as MessageId, "newsletter");
        const { makeDerived } = await import("@pochimail/classification/testing/samples");
        await tx.repositories.derived.save(makeDerived(7));
      });
      const facts = h.uow.reads.mailboxFacts;
      const company = unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, query)).find(
        (g) => g.domain === "a.test",
      );
      expect([company?.count, company?.senders]).toEqual([4, 2]);
      const children = unwrap(
        await facts.senderGroups(WS_A, ACCOUNT_1, { ...query, domain: "a.test" }),
      );
      expect(children.map((c) => [c.count, c.key.slice(0, 2)]).sort()).toEqual([
        [1, "s:"],
        [3, "s:"],
      ]);
      const ids = unwrap(
        await facts.messageIdsOfSenders(WS_A, ACCOUNT_1, "newsletter", [company?.key ?? ""], 100),
      );
      expect([...ids].sort()).toEqual(["msg-1", "msg-2", "msg-3", "msg-7"]);
      const one = unwrap(
        await facts.messageIdsOfSenders(
          WS_A,
          ACCOUNT_1,
          "newsletter",
          [children.find((c) => c.count === 1)?.key ?? ""],
          100,
        ),
      );
      expect(one).toEqual(["msg-7"]);
    },
  ),
  // Guards: unrelated people on one free mail host merged into a row that a single action hits.
  check("senderGroups keeps each address of a free mail host apart", async (h) => {
    await write(h, async (tx) => {
      await tx.repositories.messages.upsertMany(
        ["ann@gmail.com", "bob@gmail.com"].map((from, i) => makeIncomingMessage(i + 1, { from })),
      );
      const { makeDerived } = await import("@pochimail/classification/testing/samples");
      for (const n of [1, 2]) {
        await tx.repositories.messages.setCategory(WS_A, `msg-${n}` as MessageId, "newsletter");
        await tx.repositories.derived.save(makeDerived(n));
      }
    });
    const facts = h.uow.reads.mailboxFacts;
    const groups = unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, query));
    expect(groups.map((g) => [g.key.slice(0, 2), g.domain, g.count])).toEqual([
      ["s:", "gmail.com", 1],
      ["s:", "gmail.com", 1],
    ]);
    const key = groups[0]?.key ?? "";
    expect(
      unwrap(await facts.messageIdsOfSenders(WS_A, ACCOUNT_1, "newsletter", [key], 10)),
    ).toEqual(["msg-2"]);
    const weeks = unwrap(
      await facts.weeklyVolume(WS_A, ACCOUNT_1, {
        category: "newsletter",
        key,
        weeks: 1,
        now: new Date(makeIncomingMessage(2).receivedAt),
      }),
    );
    expect(weeks).toEqual([1]);
  }),
  // Guards: the people waiting longest listed last, or a sort that reads the newest email instead of the earliest.
  check("senderGroups sorts by impact, oldest and name, and pages by offset", async (h) => {
    await seed(h);
    const facts = h.uow.reads.mailboxFacts;
    const impact = unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, { ...query, sort: "impact" }));
    expect(impact.map((g) => g.count)).toEqual([3, 1]);
    const oldest = unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, { ...query, sort: "oldest" }));
    expect(oldest.map((g) => [g.key, g.firstReceivedAt])).toEqual([
      ["d:a.test", makeIncomingMessage(1).receivedAt],
      ["d:b.test", makeIncomingMessage(4).receivedAt],
    ]);
    const second = unwrap(
      await facts.senderGroups(WS_A, ACCOUNT_1, { ...query, limit: 1, offset: 1 }),
    );
    expect(second.map((g) => g.count)).toEqual([3]);
    expect(unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, { ...query, offset: 2 }))).toEqual([]);
    expect(
      unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, { ...query, sort: "name" })),
    ).toHaveLength(2);
  }),
  check(
    "typeSummary counts senders, emails and senders that can unsubscribe per type",
    async (h) => {
      await seed(h);
      const summary = unwrap(await h.uow.reads.mailboxFacts.typeSummary(WS_A, ACCOUNT_1));
      expect(summary.map((s) => [s.category, s.senders, s.emails]).sort()).toEqual([
        ["newsletter", 2, 4],
        ["promotion", 1, 1],
      ]);
    },
  ),
  check("messageIdsOfSenders lists the decided mail of those senders and type only", async (h) => {
    await seed(h);
    const groups = unwrap(await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, query));
    const many = groups.find((g) => g.count === 3);
    const ids = unwrap(
      await h.uow.reads.mailboxFacts.messageIdsOfSenders(
        WS_A,
        ACCOUNT_1,
        "newsletter",
        [many?.key ?? ""],
        100,
      ),
    );
    expect([...ids].sort()).toEqual(["msg-1", "msg-2", "msg-3"]);
    expect(
      unwrap(
        await h.uow.reads.mailboxFacts.messageIdsOfSenders(
          WS_A,
          ACCOUNT_1,
          "newsletter",
          [many?.key ?? ""],
          2,
        ),
      ),
    ).toHaveLength(2);
  }),
  // Guards: archived or trashed mail staying in the lists and counts, or not coming back when the action is undone.
  check(
    "archived and trashed mail leaves the groups and counts, and comes back when the action is undone",
    async (h) => {
      await seed(h);
      const facts = h.uow.reads.mailboxFacts;
      const ids = (...n: number[]) => n.map((i) => `msg-${i}` as MessageId);
      const INVERSE = {
        archive: "unarchive",
        unarchive: "archive",
        trash: "untrash",
        untrash: "trash",
      } as const;
      const log = (n: number, kind: "archive" | "unarchive" | "trash" | "untrash", m: number) =>
        makeActionLog(n, {
          outcome: n > 2 ? "undone" : "applied",
          command: { kind, messageIds: ids(m) },
          inverse: { kind: INVERSE[kind], messageIds: ids(m) },
        });
      const state = async () => ({
        groups: unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, query)).map((g) => g.count),
        ids: unwrap(
          await facts.messageIdsOfSenders(
            WS_A,
            ACCOUNT_1,
            "newsletter",
            unwrap(await facts.senderGroups(WS_A, ACCOUNT_1, query)).map((g) => g.key),
            100,
          ),
        ).length,
        emails: unwrap(await facts.typeSummary(WS_A, ACCOUNT_1)).find(
          (s) => s.category === "newsletter",
        )?.emails,
        sidebar: unwrap(await h.uow.reads.messages.countByType(WS_A, [ACCOUNT_1])).classified
          .newsletter,
        handled: unwrap(await facts.handledAmong(WS_A, ids(1, 2, 3, 4))),
      });
      expect(await state()).toMatchObject({ groups: [1, 3], ids: 4, emails: 4, sidebar: 4 });

      await write(h, async (tx) => {
        await tx.repositories.actionLog.append(log(1, "archive", 1));
        await tx.repositories.actionLog.append(log(2, "trash", 2));
      });
      expect(await state()).toEqual({
        groups: [1, 1],
        ids: 2,
        emails: 2,
        sidebar: 2,
        handled: ["msg-1", "msg-2"],
      });

      await write(h, async (tx) => {
        await tx.repositories.actionLog.append(log(3, "unarchive", 1));
        await tx.repositories.actionLog.append(log(4, "untrash", 2));
      });
      expect(await state()).toEqual({
        groups: [1, 3],
        ids: 4,
        emails: 4,
        sidebar: 4,
        handled: [],
      });
    },
  ),
];

export function senderGroupsContract(make: () => H | Promise<H>): void {
  registerContract("Sender groups contract", senderGroupChecks, make);
}
