// Guards: a subject left in the database or a log, or old account mail never read, or read twice.
import { existsSync, readFileSync } from "node:fs";
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { ok, unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { ACCOUNT_1, makeAccount, makeIncomingMessage, WS_A } from "@pochimail/testing/fixtures";
import { createScanPipeline, scanCursorCodec } from "@pochimail/workflows/jobs/scan-pipeline";
import { ClassifyPending } from "@pochimail/workflows/use-cases/classify-pending";
import { FindPastAccountEvents } from "@pochimail/workflows/use-cases/find-past-account-events";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { FIRST_SCAN_DONE } from "@pochimail/workflows/use-cases/run-scan";
import { SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSqliteJobQueue } from "./jobs/sqlite-job-queue.ts";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { freshPath, key, open } from "./test-support/storage.ts";

const RESET = "Password reset MARKER_9c1e";
const PLAIN = "Lunch MARKER_9c1e";
const never = new AbortController().signal;

const mail = (n: number, subject: string) =>
  makeIncomingMessage(n, { subject, from: "no-reply@fernbank.test" });

async function setUp(path = freshPath()) {
  const storage = open(path, key(9));
  const { uow } = createSqliteUnitOfWork(storage);
  unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
  const events = () =>
    storage.reader.prepare("SELECT id, account_event FROM message ORDER BY id").all();
  return { storage, uow, events, path };
}

const written: string[] = [];
const listen = () => {
  const keep = (...parts: unknown[]) => {
    written.push(String(parts));
    return true;
  };
  vi.spyOn(process.stdout, "write").mockImplementation(keep);
  vi.spyOn(process.stderr, "write").mockImplementation(keep);
  for (const level of ["log", "info", "warn", "error", "debug"] as const)
    vi.spyOn(console, level).mockImplementation(keep);
};
afterEach(() => vi.restoreAllMocks());

const onDisk = (path: string) =>
  [path, `${path}-wal`]
    .filter(existsSync)
    .map((f) => readFileSync(f, "latin1"))
    .join("");

const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };

describe("account events", () => {
  it("keeps what a synced subject proves, and the subject nowhere", async () => {
    listen();
    const { storage, uow, events, path } = await setUp();
    const provider = createFakeMailProvider();
    provider.deliver(mail(1, RESET), mail(2, PLAIN));
    unwrap(
      await new RunIncrementalSync({
        uow,
        provider,
        clock: createFakeClock(),
        cursorCodec: scanCursorCodec,
      }).execute(request, never),
    );
    expect(events()).toEqual([
      { id: "msg-1", account_event: "password-reset" },
      { id: "msg-2", account_event: null },
    ]);
    expect(unwrap(await uow.reads.messages.get(WS_A, mail(1, "").id)).subject).toBe("");
    storage.close();
    expect(onDisk(path) + written.join()).not.toContain("MARKER_9c1e");
  });

  it("drops the subject before a scan queues or stores the batch", async () => {
    listen();
    const { storage, uow, events, path } = await setUp();
    const provider = createFakeMailProvider();
    provider.deliver(mail(1, RESET));
    const clock = createFakeClock();
    const classifier = createFakeClassifier();
    const classify = vi.spyOn(classifier, "classify");
    const ran = await createScanPipeline({
      uow,
      provider,
      classifier,
      clock,
      queue: createSqliteJobQueue(storage, clock),
      random: () => 0,
      ...request,
    }).run(never);
    expect(ran.ok).toBe(true);
    // Sorting is handed what it was handed before subjects were read, so it protects what it did.
    expect(classify.mock.calls.flatMap(([batch]) => batch.map((m) => m.subject))).toEqual([""]);
    expect(events()).toEqual([{ id: "msg-1", account_event: "password-reset" }]);
    storage.close();
    expect(onDisk(path) + written.join()).not.toContain("MARKER_9c1e");
  });

  it("never makes new mail wait for old mail", async () => {
    const { uow, events } = await setUp();
    const provider = createFakeMailProvider();
    const clock = createFakeClock();
    unwrap(await uow.run((tx) => tx.repositories.cursors.set(WS_A, ACCOUNT_1, FIRST_SCAN_DONE)));
    let asked = 0;
    const runner = new SyncRunner({
      uow,
      workspaceId: WS_A,
      clock,
      scans: { busy: () => false, latest: () => undefined, start: vi.fn() },
      syncFor: () => new RunIncrementalSync({ uow, provider, clock, cursorCodec: scanCursorCodec }),
      classifyFor: () =>
        new ClassifyPending({
          uow,
          provider,
          classifier: createFakeClassifier(),
          clock,
          ...request,
        }),
      // A search that never answers.
      flaggedFor: () => ({ execute: async () => ok(undefined) }),
      stateFor: () => ({ execute: async () => ok(undefined) }),
      resortFor: () => ({ execute: async () => ok(undefined) }),
      pastFor: () => ({
        execute: () => {
          asked += 1;
          return new Promise<never>(() => undefined);
        },
      }),
      flush: async () => undefined,
      onPastError: vi.fn(),
      onCrash: vi.fn(),
    });
    for (const n of [1, 2]) {
      provider.deliver(mail(n, RESET));
      expect((await runner.run(ACCOUNT_1, never)).status).toBe("completed");
    }
    expect(events()).toHaveLength(2);
    expect(asked).toBe(1);
  });

  it("reports why old mail was not read by its code alone", async () => {
    const { uow } = await setUp();
    const provider = createFakeMailProvider();
    const clock = createFakeClock();
    unwrap(await uow.run((tx) => tx.repositories.cursors.set(WS_A, ACCOUNT_1, FIRST_SCAN_DONE)));
    const onPastError = vi.fn();
    const runner = new SyncRunner({
      uow,
      workspaceId: WS_A,
      clock,
      scans: { busy: () => false, latest: () => undefined, start: vi.fn() },
      syncFor: () => new RunIncrementalSync({ uow, provider, clock, cursorCodec: scanCursorCodec }),
      classifyFor: () =>
        new ClassifyPending({
          uow,
          provider,
          classifier: createFakeClassifier(),
          clock,
          ...request,
        }),
      flaggedFor: () => ({ execute: async () => ok(undefined) }),
      stateFor: () => ({ execute: async () => ok(undefined) }),
      resortFor: () => ({ execute: async () => ok(undefined) }),
      pastFor: () => ({
        execute: async () => {
          throw new Error(RESET);
        },
      }),
      flush: async () => undefined,
      onPastError,
      onCrash: vi.fn(),
    });
    await runner.run(ACCOUNT_1, never);
    await runner.idle();
    expect(onPastError.mock.calls).toEqual([["provider.failed"]]);
  });

  it("reads old mail a page at a time, resumes, writes only the event and stops", async () => {
    listen();
    const { storage, uow, events, path } = await setUp();
    const provider = createFakeMailProvider({ pageSize: 1 });
    const old = [mail(1, RESET), mail(2, "Your order has shipped MARKER_9c1e")];
    unwrap(
      await uow.run((tx) =>
        tx.repositories.messages.upsertMany(old.map((m) => ({ ...m, subject: "" }))),
      ),
    );
    unwrap(
      await uow.run((tx) =>
        tx.repositories.messages.setCategory(WS_A, old[0]?.id as never, "promotion"),
      ),
    );
    // The third was never synced: the search finds it, and nothing is added for it.
    provider.deliver(...old, mail(3, RESET));
    const search = vi.spyOn(provider, "searchSubjects");
    const past = () => new FindPastAccountEvents({ uow, provider }).execute(request, never);

    unwrap(await past());
    expect(events()).toMatchObject([{ account_event: "password-reset" }, { account_event: null }]);
    for (let call = 0; call < 4; call += 1) unwrap(await past());
    expect(events()).toEqual([
      { id: "msg-1", account_event: "password-reset" },
      { id: "msg-2", account_event: "order" },
    ]);
    expect(search).toHaveBeenCalledTimes(3);
    expect(unwrap(await uow.reads.messages.get(WS_A, old[0]?.id as never)).category).toBe(
      "promotion",
    );
    storage.close();
    expect(onDisk(path) + written.join()).not.toContain("MARKER_9c1e");
  });
});
