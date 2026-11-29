import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeIncomingMessage, WS_A } from "./fixtures.ts";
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

/** msg-1..3 from a@, msg-4 from b@, msg-5 from c@ (no decision), msg-6 from a@ but another type. */
async function seed(h: H) {
  const from = (n: number) => {
    if (n === 4) return "b@example.com";
    return n === 5 ? "c@example.com" : "a@example.com";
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

const query = { category: "newsletter", protectingSignals: PROTECTING, limit: 10 } as const;

const senderGroupChecks: readonly Check<H>[] = [
  // Guards: a review list that shows individual emails, counts mail with no decision, or loses a flag.
  check(
    "senderGroups gives one entry per sender of the type, newest first, counting only decided mail, with its flags",
    async (h) => {
      await seed(h);
      const groups = unwrap(await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, query));
      expect(
        groups.map((g) => [g.count, g.latestMessageId, g.size, g.suspicious, g.protecting]),
      ).toEqual([
        [1, "msg-4", null, false, false],
        [3, "msg-3", 2_000, true, true],
      ]);
      expect(groups[1]?.lastReceivedAt).toBe(makeIncomingMessage(3).receivedAt);
    },
  ),
  check("senderGroups pages after the last entry shown and stops at the end", async (h) => {
    await seed(h);
    const first = unwrap(
      await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, { ...query, limit: 1 }),
    );
    expect(first).toHaveLength(1);
    const last = first[0];
    const second = unwrap(
      await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, {
        ...query,
        limit: 1,
        after: { lastReceivedAt: last?.lastReceivedAt ?? "", senderHash: last?.senderHash ?? "" },
      }),
    );
    expect(second.map((g) => g.count)).toEqual([3]);
    const end = second[0];
    expect(
      unwrap(
        await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, {
          ...query,
          after: { lastReceivedAt: end?.lastReceivedAt ?? "", senderHash: end?.senderHash ?? "" },
        }),
      ),
    ).toEqual([]);
  }),
  check("messageIdsOfSenders lists the decided mail of those senders and type only", async (h) => {
    await seed(h);
    const groups = unwrap(await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, query));
    const many = groups.find((g) => g.count === 3);
    const ids = unwrap(
      await h.uow.reads.mailboxFacts.messageIdsOfSenders(
        WS_A,
        ACCOUNT_1,
        "newsletter",
        [many?.senderHash ?? ""],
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
          [many?.senderHash ?? ""],
          2,
        ),
      ),
    ).toHaveLength(2);
  }),
];

/** The review lists' per-sender read, shared by both stores. */
export function senderGroupsContract(make: () => H | Promise<H>): void {
  registerContract("Sender groups contract", senderGroupChecks, make);
}
