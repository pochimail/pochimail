import { makeDerived } from "@pochimail/classification/testing/samples";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import {
  type ReviewFilter,
  ATTENTION_SIGNALS_BY_FILTER as SIGNAL,
} from "@pochimail/cleanup/policies/review-filters";
import type { MessageId } from "@pochimail/kernel/ids";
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

/**
 * 1 waits for a reply; 2 waits and is from an important sender (the oldest waiting); 3 has a deadline; 4 is from an
 * important sender; 5 only guesses it waits; 6 waits but is archived; 7 waits but has no decision; 8 has a document.
 */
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
        toReview: 4,
        oldestWaitingAt: "2026-01-02T00:00:00.000Z",
      });
      expect(await sectionTotal(h, "waiting")).toBe(attention.waiting);
      expect(await sectionTotal(h, "deadlines")).toBe(attention.signals[SIGNAL.deadlines]);
      expect(await sectionTotal(h, "important")).toBe(attention.signals[SIGNAL.important]);
    },
  ),
  check("attention is empty for no account and for an account without mail", async (h) => {
    await seed(h);
    const none = { signals: {}, waiting: 0, toReview: 0, oldestWaitingAt: null };
    expect(unwrap(await h.uow.reads.mailboxFacts.attention(WS_A, []))).toEqual(none);
    expect(unwrap(await h.uow.reads.mailboxFacts.attention(WS_A, ["acc-other" as never]))).toEqual(
      none,
    );
  }),
];

/** The Overview's attention counts against the review lists, shared by both stores. */
export function attentionContract(make: () => H | Promise<H>): void {
  registerContract("Attention contract", attentionChecks, make);
}
