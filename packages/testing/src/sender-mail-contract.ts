import { makeDerived } from "@pochimail/classification/testing/samples";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { archivedElsewhereChecks } from "./archived-elsewhere-contract.ts";
import { askableSenderChecks } from "./askable-sender-contract.ts";
import { ACCOUNT_1, makeIncomingMessage, WS_A, WS_B } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

const PRESSED = "2026-03-01T00:00:00.000Z";

export const senderChecks: readonly Check<UnitOfWorkHarness>[] = [
  ...askableSenderChecks,
  ...archivedElsewhereChecks,
  // Guards: saying a sender still writes because of older mail, or naming another account's sender.
  check("senderMail names the domain and the first mail after the given time", async (h) => {
    const days = ["2026-02-20", "2026-03-09", "2026-03-07"];
    await write(h, async (tx) => {
      await tx.repositories.messages.upsertMany(
        days.map((day, i) =>
          makeIncomingMessage(i + 1, {
            from: "weekly@news.test",
            receivedAt: `${day}T00:00:00.000Z`,
          }),
        ),
      );
    });
    const { senderHash } = unwrap(await h.uow.reads.messages.get(WS_A, "msg-1" as MessageId));
    const read = async (ws: typeof WS_A, accountId: string, after: string) =>
      unwrap(await h.uow.reads.mailboxFacts.senderMail(ws, [{ accountId, senderHash, after }]));
    const sender = { accountId: ACCOUNT_1, senderHash, domain: "news.test" };
    expect(await read(WS_A, ACCOUNT_1, PRESSED)).toEqual([
      { ...sender, firstAfter: "2026-03-07T00:00:00.000Z" },
    ]);
    expect(await read(WS_A, ACCOUNT_1, "2026-03-10T00:00:00.000Z")).toEqual([sender]);
    expect(await read(WS_A, "acc-other", PRESSED)).toEqual([]);
    expect(await read(WS_B, ACCOUNT_1, PRESSED)).toEqual([]);
  }),
  // Guards: a sender stored before the account flag never being read again, or a read one fetched on every fill.
  check("unindexedSenders offers a sender whose account flag is unknown", async (h) => {
    await write(h, async (tx) => {
      await tx.repositories.messages.upsertMany(
        [1, 2].map((n) => makeIncomingMessage(n, { from: `s${n}@news.test` })),
      );
      await tx.repositories.derived.save(makeDerived(1));
      await tx.repositories.derived.save(makeDerived(2));
    });
    const hashOf = async (id: string) =>
      unwrap(await h.uow.reads.messages.get(WS_A, id as MessageId)).senderHash;
    const [unknown, read] = [await hashOf("msg-1"), await hashOf("msg-2")];
    await write(h, async (tx) => {
      await tx.repositories.senderDomains.record(WS_A, ACCOUNT_1, [
        { senderHash: unknown, domain: "news.test", accountMail: null },
        { senderHash: read, domain: "news.test", accountMail: false },
      ]);
    });
    const todo = unwrap(await h.uow.reads.mailboxFacts.unindexedSenders(WS_A, ACCOUNT_1, 10));
    expect(todo).toEqual([{ senderHash: unknown, messageId: "msg-1" }]);
  }),
  // Guards: removing Keep from a company that leaves one of its addresses kept.
  check("hashesOf names every address of one domain, in its own account", async (h) => {
    const [first, second, third] = ["1", "2", "3"].map((n) => n.repeat(64));
    await write(h, async (tx) => {
      await tx.repositories.senderDomains.record(WS_A, ACCOUNT_1, [
        { senderHash: first ?? "", domain: "news.test", accountMail: false },
        { senderHash: second ?? "", domain: "news.test", accountMail: false },
        { senderHash: third ?? "", domain: "other.test", accountMail: false },
      ]);
    });
    const of = async (ws: typeof WS_A, domain: string) =>
      unwrap(await h.uow.reads.senderDomains.hashesOf(ws, ACCOUNT_1, domain)).toSorted();
    expect(await of(WS_A, "news.test")).toEqual([first, second]);
    expect(await of(WS_B, "news.test")).toEqual([]);
  }),
];
