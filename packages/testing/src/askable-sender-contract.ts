import { makeDerived } from "@pochimail/classification/testing/samples";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { ACCOUNT_1, makeActionLog, makeIncomingMessage, WS_A } from "./fixtures.ts";
import { type UnitOfWorkHarness, writeThrough as write } from "./unit-of-work-contract.ts";

type H = UnitOfWorkHarness;
const NEWEST = "2026-03-01T00:00:00.000Z";

interface Asked {
  readonly from: string;
  readonly count?: number;
  readonly opened?: boolean;
  readonly category?: "newsletter" | "personal" | "transactional";
  readonly signal?: "needs-reply" | "has-document";
  readonly stats?: { readonly vip: boolean; readonly repliedCount: number };
  readonly kept?: boolean;
  readonly receivedAt?: string;
}

const ASKED: readonly Asked[] = [
  { from: "asked", count: 4 },
  { from: "second" },
  { from: "two", count: 2 },
  { from: "opened", count: 5, opened: true },
  { from: "replied", count: 5, stats: { vip: false, repliedCount: 1 } },
  { from: "vip", count: 5, stats: { vip: true, repliedCount: 0 } },
  { from: "kept", count: 5, kept: true },
  { from: "protected", count: 5, signal: "has-document" },
  { from: "personal", count: 5, category: "personal" },
  { from: "receipts", count: 5, category: "transactional" },
  { from: "stale", count: 5, receivedAt: "2025-01-01T00:00:00.000Z" },
];

async function seedAsked(h: H) {
  let n = 100;
  const hashes: Record<string, string> = {};
  for (const sender of ASKED) {
    const messages = Array.from({ length: sender.count ?? 3 }, () => {
      n += 1;
      return makeIncomingMessage(n, {
        from: `${sender.from}@${sender.from}.test`,
        opened: sender.opened ?? false,
        hasOneClickUnsubscribe: sender.from === "asked",
        receivedAt: sender.receivedAt ?? new Date(Date.parse(NEWEST) + n).toISOString(),
      });
    });
    const [first] = messages;
    if (first === undefined) continue;
    await write(h, async (tx) => {
      const { repositories } = tx;
      await repositories.messages.upsertMany(messages);
      for (const message of messages) {
        await repositories.messages.setCategory(WS_A, message.id, sender.category ?? "newsletter");
        await repositories.derived.save(
          makeDerived(Number(message.id.slice(4)), { messageId: message.id, confidence: 0.9 }),
        );
      }
    });
    const stored = unwrap(await h.uow.reads.messages.get(WS_A, first.id));
    hashes[sender.from] = stored.senderHash;
    await write(h, async (tx) => {
      const { repositories } = tx;
      const { senderHash } = stored;
      if (sender.signal)
        await repositories.signals.replaceForMessages(
          WS_A,
          [first.id],
          [
            {
              schemaVersion: 1,
              workspaceId: WS_A,
              messageId: first.id,
              kind: sender.signal,
              confidence: 0.9,
              detectedAt: NEWEST,
            },
          ],
        );
      if (sender.kept)
        await repositories.keepRules.save({
          schemaVersion: 1,
          workspaceId: WS_A,
          accountId: ACCOUNT_1,
          senderHash,
          ruleType: "manual",
          createdAt: NEWEST,
        });
      if (sender.stats)
        await repositories.senders.upsert({
          schemaVersion: 1,
          workspaceId: WS_A,
          accountId: ACCOUNT_1,
          address: `${sender.from}@${sender.from}.test`,
          messageCount: 5,
          openedCount: 0,
          lastMessageAt: NEWEST,
          ...sender.stats,
        });
    });
  }
  return hashes;
}

export const askableSenderChecks: readonly Check<H>[] = [
  // Guards: Pochi asking about a sender that is opened, replied to, VIP, kept, protected, personal, stale, too small or already accepted.
  check("askableSender names only a sender that keeps writing and is never opened", async (h) => {
    const hashes = await seedAsked(h);
    const ask = async (except: string[] = [], only?: string) =>
      unwrap(
        await h.uow.reads.mailboxFacts.askableSender(WS_A, [ACCOUNT_1], {
          categories: ["newsletter", "promotion", "notification"],
          protectingSignals: PROTECTING_SIGNALS,
          newestAfter: "2026-02-01T00:00:00.000Z",
          min: 3,
          except: except.map((from) => ({
            accountId: ACCOUNT_1,
            senderHash: hashes[from] ?? "",
          })),
          ...(only === undefined ? {} : { only: hashes[only] ?? "" }),
        }),
      );
    expect(await ask()).toEqual({
      accountId: ACCOUNT_1,
      senderHash: hashes.asked,
      domain: "asked.test",
      newestMessageId: "msg-104",
      emails: 4,
      canUnsubscribe: true,
    });
    expect(await ask(["asked"])).toMatchObject({ domain: "second.test", canUnsubscribe: false });
    expect(await ask(["asked", "second"])).toBeUndefined();
    for (const sender of ASKED.slice(2))
      expect([sender.from, await ask([], sender.from)]).toEqual([sender.from, undefined]);
    await write(h, async (tx) => {
      await tx.repositories.actionLog.append(
        makeActionLog(2, {
          outcome: "failed",
          command: { kind: "unsubscribe", messageIds: ["msg-104" as MessageId] },
          inverse: null,
        }),
      );
    });
    expect(await ask()).toMatchObject({ emails: 4, newestMessageId: "msg-104" });
    await write(h, async (tx) => {
      await tx.repositories.actionLog.append(
        makeActionLog(1, {
          outcome: "applied",
          command: { kind: "archive", messageIds: ["msg-104" as MessageId] },
        }),
      );
    });
    expect(await ask([], "asked")).toMatchObject({ emails: 3, newestMessageId: "msg-103" });
  }),
];
