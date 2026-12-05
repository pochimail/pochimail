import { makeDerived } from "@pochimail/classification/testing/samples";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { ReviewFilter } from "@pochimail/cleanup/policies/review-filters";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const SENDERS = ["a", "b", "c", "d", "e", "f"] as const;
const signal = (n: number, kind: string, confidence: number) => ({
  schemaVersion: 1 as const,
  workspaceId: WS_A,
  messageId: `msg-${n}` as MessageId,
  kind: kind as never,
  confidence,
  detectedAt: "2026-01-01T00:00:00.000Z",
});

/**
 * Six newsletters, one sender each. msg-1 waits for a reply (sure); msg-2 is unsure (never offered for cleanup); msg-3 is clean and can be
 * unsubscribed from; msg-4 is clean and kept; msg-5 waits for a reply and is from an important sender (both sure);
 * msg-6 has an unsure deadline.
 */
async function seed(h: H) {
  await write(h, async (tx) => {
    await tx.repositories.messages.upsertMany(
      SENDERS.map((s, i) =>
        makeIncomingMessage(i + 1, { from: `${s}@example.com`, hasListUnsubscribe: i >= 2 }),
      ),
    );
    for (let n = 1; n <= 6; n++) {
      await tx.repositories.messages.setCategory(WS_A, `msg-${n}` as MessageId, "newsletter");
      await tx.repositories.derived.save(makeDerived(n, { confidence: n === 2 ? 0.4 : 0.9 }));
    }
    await tx.repositories.signals.replaceForMessages(
      WS_A,
      [1, 5, 6].map((n) => `msg-${n}` as MessageId),
      [
        signal(1, "needs-reply", 0.9),
        signal(5, "needs-reply", 0.9),
        signal(5, "important-sender", 0.9),
        signal(6, "time-sensitive", 0.5),
      ],
    );
  });
  const groups = unwrap(
    await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, {
      category: "newsletter",
      protectingSignals: [],
      sort: "name",
      limit: 10,
      offset: 0,
    }),
  );
  const kept = groups.find((g) => g.latestMessageId === "msg-4");
  await write(h, async (tx) => {
    await tx.repositories.keepRules.save({
      schemaVersion: 1,
      workspaceId: WS_A,
      accountId: ACCOUNT_1,
      senderHash: kept?.senderHash ?? "",
      ruleType: "manual",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
  });
}

const rowsFor = async (h: H, filter?: ReviewFilter) =>
  unwrap(
    await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, {
      category: "newsletter",
      protectingSignals: PROTECTING_SIGNALS,
      sort: "recent",
      limit: 10,
      offset: 0,
      ...(filter === undefined ? {} : { filter }),
    }),
  );

const totalOf = async (h: H, filter: ReviewFilter, category = "newsletter") =>
  unwrap(
    await h.uow.reads.mailboxFacts.emailsMatching(WS_A, [ACCOUNT_1], {
      category,
      protectingSignals: PROTECTING_SIGNALS,
      filter,
    }),
  ).emails;

const EXPECTED: Record<ReviewFilter, string[]> = {
  waiting: ["msg-1"],
  deadlines: [],
  important: ["msg-5"],
  delete: ["msg-4", "msg-3"],
  archive: ["msg-4", "msg-3"],
  unsubscribe: ["msg-3"],
};

const senderFilterChecks: readonly Check<H>[] = [
  // Guards: a recommendation list that offers protected or kept mail for cleanup, or whose total is not the sum of its rows.
  check(
    "senderGroups with a filter lists what the filter means, and emailsMatching adds it up",
    async (h) => {
      await seed(h);
      expect((await rowsFor(h)).map((g) => g.latestMessageId)).toEqual([
        "msg-6",
        "msg-5",
        "msg-4",
        "msg-3",
        "msg-2",
        "msg-1",
      ]);
      for (const [filter, ids] of Object.entries(EXPECTED) as [ReviewFilter, string[]][]) {
        const groups = await rowsFor(h, filter);
        expect([filter, groups.map((g) => g.latestMessageId)]).toEqual([filter, ids]);
        const total = await totalOf(h, filter);
        expect([filter, total]).toEqual([filter, groups.reduce((sum, g) => sum + g.count, 0)]);
      }
    },
  ),
  // Guards: a group offered for cleanup because the one message carrying a protecting signal is unsure and was left out of the check (ADR 0012).
  check(
    "a protecting signal on an unsure message keeps its whole group out of the cleanup filters",
    async (h) => {
      await write(h, async (tx) => {
        await tx.repositories.messages.upsertMany(
          [1, 2].map((n) =>
            makeIncomingMessage(n, { from: "a@example.com", hasListUnsubscribe: true }),
          ),
        );
        for (const n of [1, 2]) {
          await tx.repositories.messages.setCategory(WS_A, `msg-${n}` as MessageId, "newsletter");
          await tx.repositories.derived.save(makeDerived(n, { confidence: n === 2 ? 0.4 : 0.9 }));
        }
        await tx.repositories.signals.replaceForMessages(
          WS_A,
          ["msg-2" as MessageId],
          [signal(2, "needs-reply", 0.9)],
        );
      });
      expect((await rowsFor(h)).map((g) => g.count)).toEqual([2]);
      for (const filter of ["delete", "archive", "unsubscribe"] as const) {
        expect([filter, await rowsFor(h, filter)]).toEqual([filter, []]);
        expect([filter, await totalOf(h, filter)]).toEqual([filter, 0]);
      }
    },
  ),
  // Guards: unsure mail offered for cleanup, or a row that counts mail an action does not reach (or the other way round).
  check(
    "a cleanup filter shows and reaches only the sure emails of a group; a group of unsure emails is not offered",
    async (h) => {
      await write(h, async (tx) => {
        await tx.repositories.messages.upsertMany([
          ...[1, 2].map((n) => makeIncomingMessage(n, { from: "a@example.com", size: 100 })),
          ...[3, 4].map((n) => makeIncomingMessage(n, { from: "b@example.com", size: 100 })),
        ]);
        for (const n of [1, 2, 3, 4]) {
          await tx.repositories.messages.setCategory(WS_A, `msg-${n}` as MessageId, "promotion");
          await tx.repositories.derived.save(
            makeDerived(n, { category: "promotion", confidence: n === 1 ? 0.9 : 0.4 }),
          );
        }
      });
      const facts = h.uow.reads.mailboxFacts;
      for (const filter of ["delete", "archive"] as const) {
        const groups = unwrap(
          await facts.senderGroups(WS_A, ACCOUNT_1, {
            category: "promotion",
            protectingSignals: PROTECTING_SIGNALS,
            sort: "recent",
            limit: 10,
            offset: 0,
            filter,
          }),
        );
        expect([filter, groups.map((g) => [g.latestMessageId, g.count, g.size])]).toEqual([
          filter,
          [["msg-1", 1, 100]],
        ]);
        expect([filter, await totalOf(h, filter, "promotion")]).toEqual([filter, 1]);
        // Guards: the can-go size counting mail the list leaves out.
        expect(
          unwrap(
            await facts.emailsMatching(WS_A, [ACCOUNT_1], {
              category: "promotion",
              protectingSignals: PROTECTING_SIGNALS,
              filter,
            }),
          ),
        ).toEqual({ emails: 1, size: 100 });
        const keys = unwrap(
          await facts.senderGroups(WS_A, ACCOUNT_1, {
            category: "promotion",
            protectingSignals: PROTECTING_SIGNALS,
            sort: "recent",
            limit: 10,
            offset: 0,
          }),
        ).map((g) => g.key);
        const reached = unwrap(
          await facts.messageIdsOfSenders(WS_A, ACCOUNT_1, "promotion", keys, 100, {
            protectingSignals: PROTECTING_SIGNALS,
            filter,
          }),
        );
        expect([filter, [...reached]]).toEqual([filter, ["msg-1"]]);
        const all = unwrap(
          await facts.messageIdsOfSenders(WS_A, ACCOUNT_1, "promotion", keys, 100),
        );
        expect([...all].sort()).toEqual(["msg-1", "msg-2", "msg-3", "msg-4"]);
      }
    },
  ),
  check("senderGroups says which single sender is kept", async (h) => {
    await seed(h);
    const kept = (await rowsFor(h)).filter((g) => g.kept).map((g) => g.latestMessageId);
    expect(kept).toEqual(["msg-4"]);
  }),
];

/** The review lists' recommendation filters, shared by both stores. */
export function senderFiltersContract(make: () => H | Promise<H>): void {
  registerContract("Sender filters contract", senderFilterChecks, make);
}
