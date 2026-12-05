import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeActionLog, makeIncomingMessage, WS_A, WS_B } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const OTHER = "acc-2" as AccountId;

const appliedChecks: readonly Check<H>[] = [
  // Guards: Pochi "having acted" read from a failed or pending attempt, from another account's log or another workspace.
  check("hasApplied is true only after an applied action, by account and workspace", async (h) => {
    const log = h.uow.reads.actionLog;
    await write(h, (tx) =>
      tx.repositories.messages.upsertMany([
        makeIncomingMessage(1),
        makeIncomingMessage(2, { accountId: OTHER }),
      ]),
    );
    expect(unwrap(await log.hasApplied(WS_A))).toBe(false);
    await write(h, async (tx) => {
      await tx.repositories.actionLog.append(
        makeActionLog(1, { outcome: "failed", inverse: null }),
      );
      await tx.repositories.actionLog.append(
        makeActionLog(2, {
          outcome: "pending",
          command: { kind: "archive", messageIds: ["msg-2" as MessageId] },
        }),
      );
    });
    expect(unwrap(await log.hasApplied(WS_A))).toBe(false);
    await write(h, (tx) => tx.repositories.actionLog.append(makeActionLog(3)));
    expect(unwrap(await log.hasApplied(WS_A))).toBe(true);
    expect(unwrap(await log.hasApplied(WS_A, [ACCOUNT_1]))).toBe(true);
    expect(unwrap(await log.hasApplied(WS_A, [OTHER]))).toBe(false);
    expect(unwrap(await log.hasApplied(WS_A, []))).toBe(false);
    expect(unwrap(await log.hasApplied(WS_B))).toBe(false);
  }),
];

/** The "has Pochi applied anything" read behind the first-time view, shared by both stores. */
export function actionAppliedContract(make: () => H | Promise<H>): void {
  registerContract("Action applied contract", appliedChecks, make);
}
