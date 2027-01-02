// Guards: mail sorted from a placeholder by an earlier release staying wrong, or being offered for clean-up before it is redone.

import type { Classifier } from "@pochimail/classification/ports/classifier";
import { createLayeredClassifier } from "@pochimail/classification/rules/layered-classifier";
import { LEARNED_VERSION } from "@pochimail/classification/rules/learned-layer";
import { RULES_BULK_REASON } from "@pochimail/classification/rules/rule-engine";
import {
  createRulesClassifier,
  RULES_UNSURE_REASON,
} from "@pochimail/classification/rules/rules-classifier";
import { Offline } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { ClassifyPending } from "@pochimail/workflows/use-cases/classify-pending";
import { ResortMisreadMail } from "@pochimail/workflows/use-cases/resort-misread-mail";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { FIRST_SCAN_DONE } from "@pochimail/workflows/use-cases/run-scan";
import { SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import { describe, expect, it } from "vitest";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { mail } from "./test-support/harness.ts";
import { open } from "./test-support/storage.ts";

const live = new AbortController().signal;

// People on a mailing list, whom the rules cannot decide from the real sender.
const mailbox = [1, 2, 3, 4].map((n) =>
  mail(n, { from: `jane.doe${n}@example.org`, hasListUnsubscribe: true }),
);
const ids: MessageId[] = mailbox.map((m) => m.id);

const rules = createLayeredClassifier([createRulesClassifier()], {
  category: "personal",
  confidence: 0.3,
  reason: RULES_UNSURE_REASON,
});

/** What an earlier release answered from a placeholder; the last one is the user's own choice. */
const misread: Classifier = {
  classify: async (messages) =>
    ok(
      messages.map((m) => ({
        messageId: m.id,
        category: "newsletter" as const,
        confidence: 0.6,
        reasons: [RULES_BULK_REASON],
        modelVersion: m.id === ids[3] ? LEARNED_VERSION : "rules-1",
      })),
    ),
};

async function releasedMailbox(onServer = mailbox) {
  const storage = open();
  const clock = createFakeClock();
  const { uow } = createSqliteUnitOfWork(storage, clock);
  unwrap(
    await uow.run(async (tx) => {
      unwrap(await tx.repositories.accounts.save(makeAccount()));
      return tx.repositories.messages.upsertMany(mailbox);
    }),
  );
  const provider = createFakeMailProvider({ pageSize: 2 });
  provider.deliver(...onServer);
  const deps = { uow, clock, provider, workspaceId: WS_A, accountId: ACCOUNT_1 };
  let pauses = 0;
  const pause = async () => {
    pauses += 1;
  };
  return {
    ...deps,
    storage,
    sort: (classifier: Classifier) => new ClassifyPending({ ...deps, classifier }).execute(live),
    heal: () => new ResortMisreadMail({ ...deps, classifier: rules, pause }).execute(deps, live),
    pauses: () => pauses,
    types: async () =>
      unwrap(await uow.reads.derived.listForMessages(WS_A, ids))
        .toSorted((a, b) => a.messageId.localeCompare(b.messageId))
        .map((d) => d.category),
    cleanable: async () =>
      unwrap(
        await uow.reads.mailboxFacts.emailsMatching(WS_A, [ACCOUNT_1], {
          category: "newsletter",
          filter: "delete",
          protectingSignals: [],
        }),
      ).emails,
  };
}

describe("healing mail sorted without its sender and subject", () => {
  it("does not offer it for clean-up until the account is healed", async () => {
    const run = await releasedMailbox();
    unwrap(await run.sort(misread));
    expect(await run.cleanable()).toBe(0);
    unwrap(await run.heal());
    // Only the user's own choice stays a newsletter, and it is offered again.
    expect(await run.cleanable()).toBe(1);
  });

  it("walks to the end, keeps what the user decided, and does it once", async () => {
    const run = await releasedMailbox();
    unwrap(await run.sort(misread));
    unwrap(await run.heal());
    expect(await run.types()).toEqual(["personal", "personal", "personal", "newsletter"]);
    expect(run.pauses()).toBeGreaterThan(0);
    run.provider.simulateOffline();
    unwrap(await run.heal());
  });

  it("resumes where it stopped when the provider goes offline", async () => {
    const run = await releasedMailbox();
    unwrap(await run.sort(misread));
    const sync = run.provider.sync;
    let pages = 0;
    run.provider.sync = async (cursor, signal) => {
      pages += 1;
      if (pages === 2) run.provider.faults.failWith(new Offline(), { times: 1 });
      return sync(cursor, signal);
    };
    expect((await run.heal()).ok).toBe(false);
    expect(await run.types()).toEqual(["personal", "personal", "newsletter", "newsletter"]);
    unwrap(await run.heal());
    expect(pages).toBe(3);
    expect(await run.types()).toEqual(["personal", "personal", "personal", "newsletter"]);
  });

  it("asks again for mail the provider does not return only after a day", async () => {
    const run = await releasedMailbox(mailbox.slice(1));
    // A new launch holds no sender or subject.
    const { uow } = createSqliteUnitOfWork(run.storage, run.clock);
    const asked: string[] = [];
    const provider = {
      ...run.provider,
      fetchMessages: (wanted: readonly MessageId[], signal: AbortSignal) => {
        asked.push(...wanted);
        return run.provider.fetchMessages(wanted, signal);
      },
    };
    const sort = () =>
      new ClassifyPending({ ...run, uow, provider, classifier: rules }).execute(live);
    const gone = () => asked.filter((id) => id === ids[0]).length;
    unwrap(await sort());
    unwrap(await sort());
    expect(gone()).toBe(1);
    expect(await run.types()).toHaveLength(3);
    await run.clock.advance(86_400_001);
    unwrap(await sort());
    expect(gone()).toBe(2);
  });

  it("is started by a sync that completes", async () => {
    const run = await releasedMailbox();
    unwrap(await run.sort(misread));
    unwrap(
      await run.uow.run((tx) => tx.repositories.cursors.set(WS_A, ACCOUNT_1, FIRST_SCAN_DONE)),
    );
    const none = { execute: async () => ok(undefined) };
    const runner = new SyncRunner({
      uow: run.uow,
      workspaceId: WS_A,
      clock: run.clock,
      scans: {
        busy: () => false,
        latest: () => undefined,
        start: async () => ok(undefined) as never,
      },
      syncFor: () => new RunIncrementalSync(run),
      classifyFor: () => new ClassifyPending({ ...run, classifier: rules }),
      flaggedFor: () => none,
      stateFor: () => none,
      pastFor: () => none,
      resortFor: () => new ResortMisreadMail({ ...run, classifier: rules, pause: async () => {} }),
      flush: async () => {},
      onPastError: () => {},
      onCrash: () => {},
    });
    await runner.run(ACCOUNT_1, live);
    await runner.idle();
    expect(await run.types()).toEqual(["personal", "personal", "personal", "newsletter"]);
  });
});
