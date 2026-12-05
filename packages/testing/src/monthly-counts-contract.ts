import { makeDerived } from "@pochimail/classification/testing/samples";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeActionLog, makeIncomingMessage, WS_A, WS_B } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const id = (n: number) => `msg-${n}` as MessageId;
const OTHER = "acc-2" as AccountId;

/**
 * 1-2 are promotions of January, 3 a promotion of February, 4 a newsletter of January, 5 a promotion of a year ago,
 * 6 has no decision, 7 belongs to the other account. 2 is archived, 3 was moved to Trash.
 */
const MAIL: readonly [number, string, string, AccountId][] = [
  [1, "promotion", "2026-01-05T10:00:00.000Z", ACCOUNT_1],
  [2, "promotion", "2026-01-31T23:59:59.000Z", ACCOUNT_1],
  [3, "promotion", "2026-02-01T00:00:00.000Z", ACCOUNT_1],
  [4, "newsletter", "2026-01-15T00:00:00.000Z", ACCOUNT_1],
  [5, "promotion", "2025-01-15T00:00:00.000Z", ACCOUNT_1],
  [6, "promotion", "2026-01-20T00:00:00.000Z", ACCOUNT_1],
  [7, "promotion", "2026-01-20T00:00:00.000Z", OTHER],
];

async function seed(h: H) {
  await write(h, async (tx) => {
    await tx.repositories.messages.upsertMany(
      MAIL.map(([n, , receivedAt, accountId]) => makeIncomingMessage(n, { receivedAt, accountId })),
    );
    for (const [n, category, , accountId] of MAIL) {
      await tx.repositories.messages.setCategory(WS_A, id(n), category);
      if (n !== 6)
        await tx.repositories.derived.save(
          makeDerived(n, { category: category as never, accountId }),
        );
    }
    await tx.repositories.actionLog.append(
      makeActionLog(1, {
        command: { kind: "archive", messageIds: [id(2)] },
        inverse: { kind: "unarchive", messageIds: [id(2)] },
      }),
    );
    await tx.repositories.actionLog.append(
      makeActionLog(2, {
        command: { kind: "trash", messageIds: [id(3)] },
        inverse: { kind: "untrash", messageIds: [id(3)] },
      }),
    );
  });
}

const sorted = <T extends { category: string; month: string }>(rows: readonly T[]) =>
  [...rows].sort((a, b) => `${a.category}${a.month}`.localeCompare(`${b.category}${b.month}`));

const monthlyChecks: readonly Check<H>[] = [
  // Guards: the dashboard counting undecided mail, losing the month boundary, or mixing handled mail into the wrong type or month.
  check(
    "monthly counts group the decided mail by type and UTC month, with handled mail counted apart",
    async (h) => {
      await seed(h);
      const rows = unwrap(await h.uow.reads.mailboxFacts.monthlyCounts(WS_A, [ACCOUNT_1]));
      expect(sorted(rows)).toEqual([
        { category: "newsletter", month: "2026-01", emails: 1, handled: 0 },
        { category: "promotion", month: "2025-01", emails: 1, handled: 0 },
        { category: "promotion", month: "2026-01", emails: 2, handled: 1 },
        { category: "promotion", month: "2026-02", emails: 1, handled: 1 },
      ]);
    },
  ),
  // Guards: an account switch that leaves another account's mail in, or one workspace reading another's.
  check("monthly counts follow the selected accounts and the workspace", async (h) => {
    await seed(h);
    const both = unwrap(await h.uow.reads.mailboxFacts.monthlyCounts(WS_A, [ACCOUNT_1, OTHER]));
    expect(
      both.find((row) => row.month === "2026-01" && row.category === "promotion")?.emails,
    ).toBe(3);
    expect(unwrap(await h.uow.reads.mailboxFacts.monthlyCounts(WS_A, [OTHER]))).toEqual([
      { category: "promotion", month: "2026-01", emails: 1, handled: 0 },
    ]);
    expect(unwrap(await h.uow.reads.mailboxFacts.monthlyCounts(WS_A, []))).toEqual([]);
    expect(unwrap(await h.uow.reads.mailboxFacts.monthlyCounts(WS_B, [ACCOUNT_1]))).toEqual([]);
  }),
  // Guards: an account count that includes undecided or other accounts' mail.
  check("classified counts are the decided mail of each selected account", async (h) => {
    await seed(h);
    const counts = unwrap(
      await h.uow.reads.mailboxFacts.classifiedCounts(WS_A, [ACCOUNT_1, OTHER]),
    );
    expect([...counts].sort((a, b) => (a.accountId < b.accountId ? -1 : 1))).toEqual([
      { accountId: ACCOUNT_1, emails: 5 },
      { accountId: OTHER, emails: 1 },
    ]);
    expect(unwrap(await h.uow.reads.mailboxFacts.classifiedCounts(WS_A, [OTHER]))).toEqual([
      { accountId: OTHER, emails: 1 },
    ]);
    expect(unwrap(await h.uow.reads.mailboxFacts.classifiedCounts(WS_A, []))).toEqual([]);
    expect(unwrap(await h.uow.reads.mailboxFacts.classifiedCounts(WS_B, [ACCOUNT_1]))).toEqual([]);
  }),
];

/** The mailbox-over-time read behind the Overview's dashboard, shared by both stores. */
export function monthlyCountsContract(make: () => H | Promise<H>): void {
  registerContract("Monthly counts contract", monthlyChecks, make);
}
