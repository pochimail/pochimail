import type { ActionId } from "@pochimail/actions/ids";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeActionLog, makeIncomingMessage, WS_A, WS_B } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const OTHER = "acc-2" as AccountId;
const SINCE = "2026-11-29T12:00:00.000Z";
const IN_WEEK = "2026-12-01T09:00:00.000Z";
const BEFORE = "2026-11-20T09:00:00.000Z";
const ids = (n: number[]) => n.map((i) => `msg-${i}` as MessageId);

/**
 * 1-3 arrived this week, 4 before it, 5 this week on the other account. This week: 1-2 archived, 3 moved to Trash
 * then undone, one unsubscribe, one failed archive of 4. Before the week: 4 archived.
 */
async function seed(h: H) {
  await write(h, async (tx) => {
    await tx.repositories.messages.upsertMany([
      makeIncomingMessage(1, { receivedAt: IN_WEEK }),
      makeIncomingMessage(2, { receivedAt: IN_WEEK }),
      makeIncomingMessage(3, { receivedAt: SINCE }),
      makeIncomingMessage(4, { receivedAt: BEFORE }),
      makeIncomingMessage(5, { receivedAt: IN_WEEK, accountId: OTHER }),
    ]);
    const log = (n: number, over: Parameters<typeof makeActionLog>[1]) =>
      tx.repositories.actionLog.append(
        makeActionLog(n, { actionId: `act-${n}` as ActionId, at: IN_WEEK, ...over }),
      );
    await log(1, {
      command: { kind: "archive", messageIds: ids([1, 2]) },
      inverse: { kind: "unarchive", messageIds: ids([1, 2]) },
    });
    await log(2, {
      command: { kind: "trash", messageIds: ids([3]) },
      inverse: { kind: "untrash", messageIds: ids([3]) },
    });
    await log(3, {
      actionId: "act-2" as ActionId,
      outcome: "undone",
      command: { kind: "untrash", messageIds: ids([3]) },
      inverse: { kind: "trash", messageIds: ids([3]) },
    });
    await log(4, {
      command: { kind: "unsubscribe", messageIds: ids([1]) },
      inverse: null,
      irreversible: true,
      irreversibleReason: "An unsubscribe request cannot be recalled",
    });
    await log(5, {
      outcome: "failed",
      command: { kind: "archive", messageIds: ids([4]) },
      inverse: { kind: "unarchive", messageIds: ids([4]) },
    });
    await log(6, {
      at: BEFORE,
      command: { kind: "archive", messageIds: ids([4]) },
      inverse: { kind: "unarchive", messageIds: ids([4]) },
    });
  });
}

const recentChecks: readonly Check<H>[] = [
  // Guards: "This week" counting older mail, undone or failed actions, or another account's mail.
  check(
    "recent counts take the mail received and the applied, not undone, actions since the instant",
    async (h) => {
      await seed(h);
      const { mailboxFacts } = h.uow.reads;
      expect(unwrap(await mailboxFacts.recentCounts(WS_A, [ACCOUNT_1], SINCE))).toEqual({
        received: 3,
        archived: 2,
        trashed: 0,
        unsubscribed: 1,
      });
      expect(unwrap(await mailboxFacts.recentCounts(WS_A, [ACCOUNT_1, OTHER], SINCE))).toEqual({
        received: 4,
        archived: 2,
        trashed: 0,
        unsubscribed: 1,
      });
      const none = { received: 0, archived: 0, trashed: 0, unsubscribed: 0 };
      expect(unwrap(await mailboxFacts.recentCounts(WS_A, [], SINCE))).toEqual(none);
      expect(unwrap(await mailboxFacts.recentCounts(WS_B, [ACCOUNT_1], SINCE))).toEqual(none);
    },
  ),
];

/** The "This week" read behind the Overview's quiet day, shared by both stores. */
export function recentCountsContract(make: () => H | Promise<H>): void {
  registerContract("Recent counts contract", recentChecks, make);
}
