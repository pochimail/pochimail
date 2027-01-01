import { makeDerived } from "@pochimail/classification/testing/samples";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;

const RETRY = "2026-01-01T00:00:00.000Z";

export const unclassifiedChecks: readonly Check<H>[] = [
  check(
    "listUnclassified returns only the account's messages with no derived decision, in id order, within the limit, and stops listing a message once it is classified (guards new mail that is never classified)",
    async (h) => {
      const other = "acc-2" as AccountId;
      const mail = [3, 1, 2, 4].map((n) => makeIncomingMessage(n));
      await write(h, (tx) =>
        tx.repositories.messages.upsertMany([
          ...mail,
          makeIncomingMessage(5, { accountId: other }),
        ]),
      );
      const ids = async (limit: number) =>
        unwrap(await h.uow.reads.messages.listUnclassified(WS_A, ACCOUNT_1, limit, RETRY));
      expect(await ids(10)).toEqual(["msg-1", "msg-2", "msg-3", "msg-4"]);
      expect(await ids(2)).toEqual(["msg-1", "msg-2"]);
      expect(await ids(0)).toEqual([]);

      await write(h, (tx) => tx.repositories.derived.save(makeDerived(1)));
      expect(await ids(10)).toEqual(["msg-2", "msg-3", "msg-4"]);
      expect(unwrap(await h.uow.reads.messages.listUnclassified(WS_A, other, 10, RETRY))).toEqual([
        "msg-5",
      ]);
    },
  ),
  check(
    "listUnclassified leaves out mail marked unreadable until its retry time has passed (guards gone mail asked for at every sync)",
    async (h) => {
      await write(h, (tx) =>
        tx.repositories.messages.upsertMany([1, 2].map((n) => makeIncomingMessage(n))),
      );
      const at = "2026-01-02T00:00:00.000Z";
      await write(h, (tx) =>
        tx.repositories.messages.markUnreadable(WS_A, ["msg-1" as MessageId], at),
      );
      const ids = async (retryBefore: string) =>
        unwrap(await h.uow.reads.messages.listUnclassified(WS_A, ACCOUNT_1, 10, retryBefore));
      expect(await ids(RETRY)).toEqual(["msg-2"]);
      expect(await ids("2026-01-03T00:00:00.000Z")).toEqual(["msg-1", "msg-2"]);
    },
  ),
  check(
    "countByType counts only mail with a decision per type and the rest as unclassified (guards a default label shown as a real type)",
    async (h) => {
      const other = "acc-2" as AccountId;
      await write(h, (tx) =>
        tx.repositories.messages.upsertMany([
          ...[1, 2, 3].map((n) => makeIncomingMessage(n)),
          makeIncomingMessage(4, { accountId: other }),
        ]),
      );
      await write(h, (tx) => tx.repositories.derived.save(makeDerived(1)));
      const counted = unwrap(await h.uow.reads.messages.countByType(WS_A, [ACCOUNT_1]));
      expect(Object.values(counted.classified).reduce((a, b) => a + b, 0)).toBe(1);
      expect(counted.unclassified).toBe(2);
      const none = unwrap(await h.uow.reads.messages.countByType(WS_A, []));
      expect(none.unclassified).toBe(0);
    },
  ),
  check(
    "countByType with receivedSince counts only mail received from that instant, sorted or not (guards new mail missed or old mail counted as new)",
    async (h) => {
      await write(h, (tx) =>
        tx.repositories.messages.upsertMany([1, 2, 3].map((n) => makeIncomingMessage(n))),
      );
      await write(h, (tx) => tx.repositories.derived.save(makeDerived(2)));
      const since = makeIncomingMessage(2).receivedAt;
      const counted = unwrap(await h.uow.reads.messages.countByType(WS_A, [ACCOUNT_1], since));
      expect(Object.values(counted.classified).reduce((a, b) => a + b, 0)).toBe(1);
      expect(counted.unclassified).toBe(1);
    },
  ),
];

export function unclassifiedContract(make: () => H | Promise<H>): void {
  registerContract("Unclassified messages contract", unclassifiedChecks, make);
}
