import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { ProposeSuggestions } from "@pochimail/cleanup/use-cases/propose-suggestions";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeAccount, makeActionLog, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender } from "../test-support/harness.ts";

const scope = { category: "newsletter", protectingSignals: PROTECTING_SIGNALS } as const;

function fileAsNewsletters(h: ReturnType<typeof harness>) {
  h.storage.writer.prepare("UPDATE message SET category = 'newsletter'").run();
  h.storage.writer
    .prepare(
      `INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at)
       SELECT workspace_id, id, account_id, 'newsletter', 'Never opened', 0.9, 'test', received_at FROM message`,
    )
    .run();
}

async function unsubscribe(h: ReturnType<typeof harness>, id: MessageId) {
  unwrap(
    await h.uow.run(async (tx) => {
      unwrap(
        await tx.repositories.actionLog.append(
          makeActionLog(1, {
            outcome: "applied",
            command: { kind: "unsubscribe", messageIds: [id] },
            inverse: null,
            irreversible: true,
            irreversibleReason: "An unsubscribe request cannot be recalled",
          }),
        ),
      );
      return ok(undefined);
    }),
  );
}

async function twoSenders() {
  const h = harness();
  const messages = [1, 2, 3, 4].map((n) =>
    mail(n, { from: sender(n % 2), hasOneClickUnsubscribe: true }),
  );
  await put(h, messages);
  fileAsNewsletters(h);
  return { h, facts: h.uow.reads.mailboxFacts, messages };
}

describe("a sender already unsubscribed", () => {
  // Guards: Unsubscribe offered again for a sender whose request already went through.
  it("is no longer offered Unsubscribe, while its mail can still be moved", async () => {
    const { h, facts, messages } = await twoSenders();
    const read = async () => ({
      groups: unwrap(
        await facts.senderGroups(WS_A, ACCOUNT_1, { ...scope, sort: "name", limit: 10, offset: 0 }),
      ),
      types: unwrap(await facts.typeSummary(WS_A, ACCOUNT_1)),
      asked: unwrap(
        await facts.askableSender(WS_A, [ACCOUNT_1], {
          except: [],
          categories: ["newsletter"],
          protectingSignals: PROTECTING_SIGNALS,
          min: 1,
          newestAfter: new Date(0).toISOString(),
        }),
      ),
    });
    expect((await read()).groups.map((g) => g.canUnsubscribe)).toEqual([true, true]);
    const first = (await read()).asked;
    const from = messages.find((m) => m.id === first?.newestMessageId)?.from;
    const ids = messages.filter((m) => m.from === from).map((m) => m.id);

    await unsubscribe(h, ids[0] as MessageId);

    const after = await read();
    expect(after.groups.map((g) => g.canUnsubscribe).sort()).toEqual([false, true]);
    expect(after.groups.map((g) => g.count)).toEqual([2, 2]);
    expect(after.types).toMatchObject([{ emails: 4, canUnsubscribe: 1 }]);
    expect(after.asked?.senderHash).not.toBe(first?.senderHash);
  });
});

describe("a scan after an unsubscribe", () => {
  // Guards: the next scan proposing Unsubscribe again for a sender who was already asked to stop.
  it("proposes to archive that sender's unopened mail instead", async () => {
    const h = harness();
    const messages = [1, 2, 3].map((n) =>
      mail(n, { from: sender(1), hasOneClickUnsubscribe: true, savedCount: 0 }),
    );
    unwrap(await h.uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
    await put(h, messages);
    fileAsNewsletters(h);
    await unsubscribe(h, messages[0]?.id as MessageId);

    const made = unwrap(
      await new ProposeSuggestions({
        uow: h.uow,
        clock: { now: () => new Date("2026-01-01T00:00:00Z") },
      }).execute({ workspaceId: WS_A, accountId: ACCOUNT_1 }, new AbortController().signal),
    );

    expect(made.map((s) => s.recommendation.kind)).toEqual(["archive"]);
  });
});
