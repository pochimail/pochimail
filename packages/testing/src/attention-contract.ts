import { makeDerived } from "@pochimail/classification/testing/samples";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import {
  type ReviewFilter,
  ATTENTION_SIGNALS_BY_FILTER as SIGNAL,
} from "@pochimail/cleanup/policies/review-filters";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeActionLog, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const id = (n: number) => `msg-${n}` as MessageId;
const CATEGORIES = ["personal", "newsletter", "promotion", "notification", "transactional"];

const signal = (n: number, kind: string, confidence: number) => ({
  schemaVersion: 1 as const,
  workspaceId: WS_A,
  messageId: id(n),
  kind: kind as never,
  confidence,
  detectedAt: "2026-01-01T00:00:00.000Z",
});

const MAIL: readonly [number, string, string][] = [
  [1, "personal", "2026-01-03T00:00:00.000Z"],
  [2, "personal", "2026-01-02T00:00:00.000Z"],
  [3, "transactional", "2026-01-04T00:00:00.000Z"],
  [4, "newsletter", "2026-01-05T00:00:00.000Z"],
  [5, "personal", "2026-01-06T00:00:00.000Z"],
  [6, "personal", "2025-12-01T00:00:00.000Z"],
  [7, "personal", "2025-12-02T00:00:00.000Z"],
  [8, "promotion", "2026-01-07T00:00:00.000Z"],
];

async function seed(h: H) {
  await write(h, async (tx) => {
    await tx.repositories.messages.upsertMany(
      MAIL.map(([n, , receivedAt]) => makeIncomingMessage(n, { receivedAt })),
    );
    for (const [n, category] of MAIL) {
      await tx.repositories.messages.setCategory(WS_A, id(n), category);
      if (n !== 7)
        await tx.repositories.derived.save(makeDerived(n, { category: category as never }));
    }
    await tx.repositories.signals.replaceForMessages(
      WS_A,
      MAIL.map(([n]) => id(n)),
      [
        signal(1, SIGNAL.waiting, 0.8),
        signal(2, SIGNAL.waiting, 0.8),
        signal(2, SIGNAL.important, 0.9),
        signal(3, SIGNAL.deadlines, 0.6),
        signal(4, SIGNAL.important, 0.9),
        signal(5, SIGNAL.waiting, 0.5),
        signal(6, SIGNAL.waiting, 0.8),
        signal(7, SIGNAL.waiting, 0.8),
        signal(8, "has-document", 0.9),
      ],
    );
    await tx.repositories.actionLog.append(
      makeActionLog(1, {
        outcome: "applied",
        command: { kind: "archive", messageIds: [id(6)] },
        inverse: { kind: "unarchive", messageIds: [id(6)] },
      }),
    );
  });
}

const ACCOUNT_2 = "acc-2" as AccountId;
type Sender = readonly [string, AccountId];

async function seedSenders(h: H, senders: readonly Sender[]) {
  await write(h, async (tx) => {
    const mail = senders.flatMap(([from, accountId]) => [
      { from, accountId, category: "personal" as const, kinds: [SIGNAL.waiting, SIGNAL.deadlines] },
      { from, accountId, category: "transactional" as const, kinds: [SIGNAL.important] },
    ]);
    await tx.repositories.messages.upsertMany(
      mail.map(({ from, accountId }, at) => makeIncomingMessage(at + 1, { from, accountId })),
    );
    for (const [at, { category }] of mail.entries()) {
      await tx.repositories.messages.setCategory(WS_A, id(at + 1), category);
      await tx.repositories.derived.save(makeDerived(at + 1, { category }));
    }
    await tx.repositories.signals.replaceForMessages(
      WS_A,
      mail.map((_, at) => id(at + 1)),
      mail.flatMap(({ kinds }, at) => kinds.map((kind) => signal(at + 1, kind, 0.8))),
    );
  });
}

const senderCounts = async (h: H) => {
  const accounts = [ACCOUNT_1, ACCOUNT_2];
  const found = unwrap(await h.uow.reads.mailboxFacts.attention(WS_A, accounts));
  return [found.waiting, found.deadlines, found.important];
};

const sectionTotal = async (h: H, filter: ReviewFilter) => {
  let total = 0;
  for (const category of CATEGORIES)
    total += unwrap(
      await h.uow.reads.mailboxFacts.emailsMatching(WS_A, [ACCOUNT_1], {
        category,
        protectingSignals: PROTECTING_SIGNALS,
        filter,
      }),
    ).emails;
  return total;
};

const attentionChecks: readonly Check<H>[] = [
  // Guards: an Overview figure that counts guesses, archived or undecided mail, or that differs from the list its button opens.
  check(
    "attention counts only the sure signals of the mail the lists show, and each figure is its list's total",
    async (h) => {
      await seed(h);
      const attention = unwrap(await h.uow.reads.mailboxFacts.attention(WS_A, [ACCOUNT_1]));
      expect(attention).toEqual({
        signals: {
          [SIGNAL.waiting]: 2,
          [SIGNAL.important]: 2,
          [SIGNAL.deadlines]: 1,
          "has-document": 1,
        },
        waiting: 1,
        deadlines: 1,
        important: 1,
        toReview: 4,
        oldestWaitingAt: "2026-01-02T00:00:00.000Z",
      });
      expect(await sectionTotal(h, "waiting")).toBe(attention.waiting);
      expect(await sectionTotal(h, "deadlines")).toBe(attention.signals[SIGNAL.deadlines]);
      expect(await sectionTotal(h, "important")).toBe(attention.signals[SIGNAL.important]);
    },
  ),
  // Guards: a figure counting emails, so it exceeds the senders its sheet lists.
  check("a sender counts once, however many emails of whatever type", async (h) => {
    await seedSenders(h, [
      ["a@one.test", ACCOUNT_1],
      ["a@one.test", ACCOUNT_1],
      ["b@two.test", ACCOUNT_1],
    ]);
    expect(await senderCounts(h)).toEqual([2, 2, 2]);
  }),
  // Guards: two addresses of one company counted twice while the list shows one row.
  check("two senders of one domain count once", async (h) => {
    await seedSenders(h, [
      ["a@acme.test", ACCOUNT_1],
      ["b@acme.test", ACCOUNT_1],
    ]);
    expect(await senderCounts(h)).toEqual([1, 1, 1]);
  }),
  // Guards: one sender on two accounts counted once while the list shows a row per account.
  check("one sender on two accounts counts once per account", async (h) => {
    await seedSenders(h, [
      ["a@acme.test", ACCOUNT_1],
      ["a@acme.test", ACCOUNT_2],
    ]);
    expect(await senderCounts(h)).toEqual([2, 2, 2]);
  }),
  check("attention is empty for no account and for an account without mail", async (h) => {
    await seed(h);
    const none = {
      signals: {},
      waiting: 0,
      deadlines: 0,
      important: 0,
      toReview: 0,
      oldestWaitingAt: null,
    };
    expect(unwrap(await h.uow.reads.mailboxFacts.attention(WS_A, []))).toEqual(none);
    expect(unwrap(await h.uow.reads.mailboxFacts.attention(WS_A, ["acc-other" as never]))).toEqual(
      none,
    );
  }),
];

export function attentionContract(make: () => H | Promise<H>): void {
  registerContract("Attention contract", attentionChecks, make);
}
