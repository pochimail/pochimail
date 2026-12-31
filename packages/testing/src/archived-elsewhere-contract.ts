import { makeDerived } from "@pochimail/classification/testing/samples";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const SECTION = { category: "newsletter", protectingSignals: PROTECTING_SIGNALS } as const;
const PICK = { protectingSignals: PROTECTING_SIGNALS, actionableOnly: true } as const;

/** Sender "gone" was archived outside the app; sender "here" is still in the inbox. */
async function seed(h: H) {
  await write(h, async (tx) => {
    const { repositories } = tx;
    await repositories.messages.upsertMany(
      [1, 2, 3].map((n) =>
        makeIncomingMessage(n, {
          from: n === 3 ? "here@here.test" : "gone@gone.test",
          size: 1_000,
          outOfInbox: n !== 3,
        }),
      ),
    );
    for (const n of [1, 2, 3]) {
      await repositories.messages.setCategory(WS_A, `msg-${n}` as MessageId, "newsletter");
      await repositories.derived.save(makeDerived(n, { confidence: 0.9 }));
    }
  });
  const groups = unwrap(
    await h.uow.reads.mailboxFacts.senderGroups(WS_A, ACCOUNT_1, {
      ...SECTION,
      sort: "recent",
      limit: 20,
      offset: 0,
    }),
  );
  const gone = groups.find((each) => each.latestMessageId === "msg-2");
  if (gone === undefined) throw new Error("no group for the archived sender");
  return gone;
}

export const archivedElsewhereChecks: readonly Check<H>[] = [
  // Guards: mail archived in Gmail offered for archive again, or no longer offered for trash.
  check("mail outside the inbox counts for trash and not for archive", async (h) => {
    const gone = await seed(h);
    const facts = h.uow.reads.mailboxFacts;
    expect([gone.actionable, gone.actionableSize, gone.archivable, gone.archivableSize]).toEqual([
      2,
      2_000,
      0,
      null,
    ]);
    const totals = unwrap(
      await facts.confidenceTotals(WS_A, [ACCOUNT_1], { ...SECTION, except: [] }),
    );
    expect([totals.sure.emails, totals.sure.archivable]).toEqual([
      3,
      { senders: 1, emails: 1, size: 1_000 },
    ]);
    const sure = async (inboxOnly: boolean) =>
      unwrap(
        await facts.messageIdsOfConfidence(WS_A, ACCOUNT_1, {
          ...SECTION,
          confidence: "sure",
          except: [],
          limit: 100,
          inboxOnly,
        }),
      );
    expect(await sure(true)).toEqual(["msg-3"]);
    expect(await sure(false)).toHaveLength(3);
    const picked = async (inboxOnly: boolean) =>
      unwrap(
        await facts.messageIdsOfSenders(WS_A, ACCOUNT_1, "newsletter", [gone.key], 100, {
          ...PICK,
          inboxOnly,
        }),
      );
    expect(await picked(true)).toEqual([]);
    expect(await picked(false)).toEqual(["msg-2", "msg-1"]);
  }),
  // Guards: an accepted sender's run archiving mail that already left the inbox.
  check("an accepted sender's run leaves out mail outside the inbox", async (h) => {
    const gone = await seed(h);
    const ids = await h.uow.reads.mailboxFacts.messageIdsOfAcceptedSender(WS_A, ACCOUNT_1, {
      senderHash: gone.senderHash ?? "",
      since: makeIncomingMessage(0).receivedAt,
      exceptCategories: [],
      protectingSignals: PROTECTING_SIGNALS,
      limit: 100,
    });
    expect(unwrap(ids)).toEqual([]);
  }),
];
