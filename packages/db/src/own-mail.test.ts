// Guards: your own sent mail offered for clean-up, or a mail you answered still waiting for a reply.
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { makeDerived } from "@pochimail/classification/testing/samples";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { ProposeSuggestions } from "@pochimail/cleanup/use-cases/propose-suggestions";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { ACCOUNT_1, makeAccount, makeIncomingMessage, WS_A } from "@pochimail/testing/fixtures";
import { createInMemoryJobQueue } from "@pochimail/testing/in-memory-job-queue";
import { createInMemoryUnitOfWork } from "@pochimail/testing/in-memory-store";
import { createScanPipeline } from "@pochimail/workflows/jobs/scan-pipeline";
import { describe, expect, it } from "vitest";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { freshPath, key, open } from "./test-support/storage.ts";
import type { UnitOfWork } from "./unit-of-work-types.ts";

const never = new AbortController().signal;
const owner = makeAccount().address;
const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };

async function typedMailbox(uow: UnitOfWork) {
  unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
  // Your newsletter outnumbers the other, so it would be asked about first.
  const mail = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
    makeIncomingMessage(n, {
      from: n <= 5 ? owner : "news@shop.example.net",
      receivedAt: `2026-01-0${n}T00:00:00.000Z`,
      savedCount: 0,
      flagged: false,
    }),
  );
  unwrap(
    await uow.run(async (tx) => {
      const stored = await tx.repositories.messages.upsertMany(mail);
      if (!stored.ok) return stored;
      for (const [index, message] of mail.entries()) {
        const set = await tx.repositories.messages.setCategory(WS_A, message.id, "newsletter");
        if (!set.ok) return set;
        const saved = await tx.repositories.derived.save(
          makeDerived(index + 1, { category: "newsletter", confidence: 0.9 }),
        );
        if (!saved.ok) return saved;
      }
      return stored;
    }),
  );
  const own = unwrap(await uow.reads.messages.get(WS_A, mail[0]?.id as MessageId));
  return { ownHash: own.senderHash, others: mail.slice(5).map((m) => m.id) };
}

describe.each([
  ["SQLite", () => createSqliteUnitOfWork(open(freshPath(), key(9))).uow],
  ["memory", () => createInMemoryUnitOfWork().uow],
])("your own newsletter in %s", (_, create) => {
  it("is not listed, asked about, taken by a sender rule or proposed", async () => {
    const uow: UnitOfWork = create();
    const { ownHash, others } = await typedMailbox(uow);
    const facts = uow.reads.mailboxFacts;
    const section = { category: "newsletter", protectingSignals: PROTECTING_SIGNALS };
    const groups = unwrap(
      await facts.senderGroups(WS_A, ACCOUNT_1, {
        ...section,
        sort: "volume",
        limit: 10,
        offset: 0,
      }),
    );
    expect(groups.map((g) => g.count)).toEqual([3]);
    const totals = unwrap(
      await facts.confidenceTotals(WS_A, [ACCOUNT_1], { ...section, except: [] }),
    );
    expect(Object.values(totals).reduce((sum, t) => sum + t.emails, 0)).toBe(3);
    expect(
      unwrap(await uow.reads.messages.countByType(WS_A, [ACCOUNT_1])).classified.newsletter,
    ).toBe(3);
    const asked = unwrap(
      await facts.askableSender(WS_A, [ACCOUNT_1], {
        categories: ["newsletter"],
        protectingSignals: PROTECTING_SIGNALS,
        newestAfter: "2025-01-01T00:00:00.000Z",
        min: 3,
        except: [],
      }),
    );
    expect(asked?.emails).toBe(3);
    const ruled = unwrap(
      await facts.messageIdsOfAcceptedSender(WS_A, ACCOUNT_1, {
        senderHash: ownHash,
        since: "2025-01-01T00:00:00.000Z",
        exceptCategories: [],
        protectingSignals: PROTECTING_SIGNALS,
        limit: 10,
      }),
    );
    expect(ruled).toEqual([]);
    const proposed = unwrap(
      await new ProposeSuggestions({ uow, clock: createFakeClock() }).execute(request, never),
    );
    expect(proposed.map((s) => [...s.recommendation.messageIds].sort())).toEqual([others]);
  });
});

describe("your own mail", () => {
  it("answers the mail before it from the first scan", async () => {
    const storage = open(freshPath(), key(9));
    const { uow } = createSqliteUnitOfWork(storage);
    unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
    const clock = createFakeClock();
    const provider = createFakeMailProvider();
    const reply = makeIncomingMessage(2, {
      from: owner,
      threadId: makeIncomingMessage(1).threadId,
      receivedAt: "2026-01-02T00:00:00.000Z",
    });
    provider.deliver(makeIncomingMessage(1, { receivedAt: "2026-01-01T00:00:00.000Z" }), reply);

    unwrap(
      await createScanPipeline({
        uow,
        provider,
        clock,
        classifier: createFakeClassifier(),
        queue: createInMemoryJobQueue(clock),
        random: () => 0,
        ...request,
      }).run(never),
    );

    const rows = (sql: string) => storage.reader.prepare(sql).all();
    expect(rows("SELECT message_id FROM signal WHERE kind = 'needs-reply'")).toEqual([]);
  });
});
