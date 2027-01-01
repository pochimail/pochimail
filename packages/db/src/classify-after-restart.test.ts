// Guards: mail sorted again after a restart being decided from a placeholder sender and an empty subject.

import { createLayeredClassifier } from "@pochimail/classification/rules/layered-classifier";
import {
  createRulesClassifier,
  RULES_UNSURE_REASON,
} from "@pochimail/classification/rules/rules-classifier";
import type { MessageId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { ClassifyPending } from "@pochimail/workflows/use-cases/classify-pending";
import { ReclassifyUnsure } from "@pochimail/workflows/use-cases/reclassify-unsure";
import { RunScan } from "@pochimail/workflows/use-cases/run-scan";
import { describe, expect, it } from "vitest";
import { createSqliteJobQueue } from "./jobs/sqlite-job-queue.ts";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { mail } from "./test-support/harness.ts";
import { freshPath, open } from "./test-support/storage.ts";

const live = new AbortController().signal;

// People on a mailing list: the rules cannot decide them from the real sender.
const listMail = (count: number) =>
  Array.from({ length: count }, (_, n) =>
    mail(n + 1, { from: `jane.doe${n}@example.org`, hasListUnsubscribe: true }),
  );

const classifier = createLayeredClassifier([createRulesClassifier()], {
  category: "personal",
  confidence: 0.3,
  reason: RULES_UNSURE_REASON,
});

/** One run of the app on a database: a new run holds no sender or subject. */
function launch(path: string, mailbox: ReturnType<typeof listMail>, pageSize = 50) {
  const storage = open(path);
  const clock = createFakeClock();
  const { uow } = createSqliteUnitOfWork(storage, clock);
  const provider = createFakeMailProvider({ pageSize });
  provider.deliver(...mailbox);
  const read: string[] = [];
  const fetchMessages: typeof provider.fetchMessages = (ids, signal) => {
    read.push(...ids);
    return provider.fetchMessages(ids, signal);
  };
  return {
    storage,
    uow,
    clock,
    classifier,
    provider: { ...provider, fetchMessages },
    read,
    queue: createSqliteJobQueue(storage, clock),
    workspaceId: WS_A,
    accountId: ACCOUNT_1,
  };
}
type Run = ReturnType<typeof launch>;

/** A path with an account and this mail stored, never sorted, by a run that has ended. */
async function stored(mailbox: ReturnType<typeof listMail>) {
  const path = freshPath();
  const first = launch(path, mailbox);
  unwrap(
    await first.uow.run(async (tx) => {
      unwrap(await tx.repositories.accounts.save(makeAccount()));
      return tx.repositories.messages.upsertMany(mailbox);
    }),
  );
  first.storage.close();
  return path;
}

const decisions = async (run: Run, mailbox: ReturnType<typeof listMail>) => {
  const ids: MessageId[] = mailbox.map((m) => m.id);
  const derived = unwrap(await run.uow.reads.derived.listForMessages(WS_A, ids));
  return { sorted: derived.length, types: [...new Set(derived.map((d) => d.category))] };
};
// What the rules answer for a person on a list; from a placeholder they answer "newsletter".
const unsure = "personal";

describe("sorting stored mail after its sender and subject are gone", () => {
  it("reads mail stored before a restart again before sorting it", async () => {
    const mailbox = listMail(3);
    const run = launch(await stored(mailbox), mailbox);
    unwrap(await new ClassifyPending(run).execute(live));
    expect(await decisions(run, mailbox)).toEqual({ sorted: 3, types: [unsure] });
    expect(run.read).toHaveLength(3);
  });

  it("leaves mail the provider no longer holds unsorted, without hiding the rest", async () => {
    const mailbox = listMail(5);
    const run = launch(await stored(mailbox), mailbox.slice(3));
    unwrap(await new ClassifyPending({ ...run, batchSize: 2 }).execute(live));
    expect(await decisions(run, mailbox)).toEqual({ sorted: 2, types: [unsure] });
    expect(unwrap(await run.uow.reads.messages.countByCategory(WS_A, [ACCOUNT_1])).newsletter).toBe(
      0,
    );
  });

  it("sorts a first scan with more mail in hand than is kept without reading any of it twice", async () => {
    const mailbox = listMail(600);
    const path = await stored([]);
    const run = launch(path, mailbox, 500);
    const scanned = await new RunScan({
      ...run,
      random: () => 0.5,
      flush: async () => {},
    }).execute({ jobId: "job-1" }, live);
    expect(scanned.ok).toBe(true);
    expect(await decisions(run, mailbox)).toEqual({ sorted: 600, types: [unsure] });
    expect(run.read).toEqual([]);
  });

  it("redoes unsure mail it no longer holds from what the provider holds", async () => {
    const mailbox = listMail(300);
    const run = launch(await stored([]), mailbox, 500);
    await new RunScan({ ...run, random: () => 0.5, flush: async () => {} }).execute(
      { jobId: "job-1" },
      live,
    );
    expect(unwrap(await new ReclassifyUnsure(run).execute(live)).retried).toBeGreaterThan(0);
    expect(run.read.length).toBeGreaterThan(0);
    expect(await decisions(run, mailbox)).toEqual({ sorted: 300, types: [unsure] });
  });
});
