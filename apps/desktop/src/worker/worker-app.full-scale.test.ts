import { createGroundTruthClassifier } from "@pochimail/classification/testing/ground-truth-classifier";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { SummarizeMailbox } from "@pochimail/cleanup/use-cases/summarize-mailbox";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { createLogger } from "@pochimail/logger/logger";
import { createFakeTimer } from "@pochimail/testing/fake-timer";
import {
  generateMailbox,
  MAILBOX_SCALES,
  MOCK_DATASET,
} from "@pochimail/testing/fixture-mailbox/generator";
import { readMailbox } from "@pochimail/testing/fixture-mailbox/mailbox-reader";
import { describe, expect, it } from "vitest";
import { DEMO_SEED } from "#shared/demo.ts";
import { createWorkerApp } from "./app.ts";
import { createFixtureAdapters, DEMO_HISTORY_CAPS } from "./fixture-adapters.ts";

describe("worker app at the brief §6 mock dataset size", () => {
  it("scanning the full fixture stores all 48,312 emails and the Overview figures are the fixture's own totals (guards a scan that drops mail, or figures that drift, at real mailbox size)", async () => {
    const mailbox = generateMailbox({ seed: DEMO_SEED, scale: "full" });
    const labels = new Map(mailbox.labels.messages.map((l) => [l.messageId, l.category] as const));
    expect(mailbox.labels.totals.messages).toBe(MOCK_DATASET.totalMessages);
    expect(MAILBOX_SCALES.full).toBe(MOCK_DATASET.totalMessages);

    let jobs = 0;
    const adapters = await createFixtureAdapters({
      scale: "full",
      timer: createFakeTimer(),
      logger: createLogger({ sink: { write: () => {} } }),
      classifier: createGroundTruthClassifier(labels),
      newJobId: () => `job-${++jobs}`,
      pageSize: 1_000,
    });
    const app = createWorkerApp(adapters);
    for (const account of mailbox.accounts)
      await app.handlers.procedures["scan.start"]?.({ accountId: account.id });
    await app.idle();

    const overview = await app.handlers.procedures["overview.get"]?.({});
    expect(overview?.scanned).toBe(MOCK_DATASET.totalMessages);

    const summary = await new SummarizeMailbox({
      uow: adapters.uow,
      clock: adapters.clock,
    }).execute({
      workspaceId: adapters.workspaceId,
      accountIds: mailbox.accounts.map((a) => a.id as never),
    });
    expect(summary.ok && summary.value.categories).toEqual(MOCK_DATASET.categories);
    const handled = unwrap(
      await adapters.uow.reads.mailboxFacts.handledAmong(adapters.workspaceId, [
        ...labels.keys(),
      ] as MessageId[]),
    );
    expect(handled).toHaveLength(DEMO_HISTORY_CAPS.archived + DEMO_HISTORY_CAPS.trashed);
    const handledIn = (category: string) =>
      handled.filter((id) => labels.get(id) === category).length;
    for (const category of ["newsletter", "promotion", "notification"] as const) {
      const totals = unwrap(
        await adapters.uow.reads.mailboxFacts.confidenceTotals(
          adapters.workspaceId,
          mailbox.accounts.map((a) => a.id as never),
          { category, protectingSignals: PROTECTING_SIGNALS, except: [] },
        ),
      );
      const listed = Object.values(totals).reduce((sum, each) => sum + each.emails, 0);
      expect(listed).toBe(MOCK_DATASET.categories[category] - handledIn(category));
    }

    const figures = overview?.figures;
    expect(figures?.savedCount).toBe(MOCK_DATASET.documents);
    expect(figures?.savedSize).toBe(mailbox.labels.totals.attachmentBytes);
    expect(figures?.archived).toBe(DEMO_HISTORY_CAPS.archived);
    expect(figures?.unsubscribed).toBe(DEMO_HISTORY_CAPS.unsubscribed);
    const [firstAccount] = mailbox.accounts;
    if (!firstAccount) throw new Error("generator returned no account");
    const documents = new Set(
      mailbox.labels.messages
        .filter((l) => l.signals.includes("has-document"))
        .map((l) => l.messageId),
    );
    const trashed = readMailbox(firstAccount.mbox, {
      accountId: firstAccount.id,
      workspaceId: mailbox.workspaceId,
    })
      .filter((m) => documents.has(m.message.id))
      .slice(0, DEMO_HISTORY_CAPS.trashed);
    expect(trashed).toHaveLength(DEMO_HISTORY_CAPS.trashed);
    expect(figures?.deletableSize).toBe(trashed.reduce((sum, m) => sum + (m.message.size ?? 0), 0));
    expect(figures?.deletableSize).toBeGreaterThan(0);
    expect(figures?.totalSize).toBeGreaterThan(figures?.savedSize ?? 0);
  }, 600_000);
});
