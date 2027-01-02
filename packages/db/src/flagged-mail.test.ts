// Guards: starred mail cleaned up: mail stored before flags were read, or a star added after sorting.
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { Offline, type ProviderError, ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import { createFakeMailProvider } from "@pochimail/testing/fake-mail-provider";
import { ACCOUNT_1, makeAccount, makeIncomingMessage, WS_A } from "@pochimail/testing/fixtures";
import { ClassifyPending } from "@pochimail/workflows/use-cases/classify-pending";
import { FindFlaggedMail } from "@pochimail/workflows/use-cases/find-flagged-mail";
import { RunIncrementalSync } from "@pochimail/workflows/use-cases/run-incremental-sync";
import { FIRST_SCAN_DONE } from "@pochimail/workflows/use-cases/run-scan";
import { SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import { describe, expect, it, vi } from "vitest";
import { createSqliteUnitOfWork } from "./sqlite-unit-of-work.ts";
import { freshPath, key, open } from "./test-support/storage.ts";

const request = { workspaceId: WS_A, accountId: ACCOUNT_1 };
const never = new AbortController().signal;
const mail = (n: number, flagged?: boolean) => {
  const { flagged: _, ...rest } = makeIncomingMessage(n);
  return flagged === undefined ? rest : { ...rest, flagged };
};

async function setUp() {
  const storage = open(freshPath(), key(9));
  const { uow } = createSqliteUnitOfWork(storage);
  unwrap(await uow.run((tx) => tx.repositories.accounts.save(makeAccount())));
  const clock = createFakeClock();
  const provider = createFakeMailProvider({ pageSize: 1 });
  const sync = () => new RunIncrementalSync({ uow, provider, clock }).execute(request, never);
  const sort = () =>
    new ClassifyPending({
      uow,
      provider,
      classifier: createFakeClassifier(),
      clock,
      ...request,
    }).execute(never);
  const marks = () =>
    storage.reader
      .prepare(
        "SELECT message_id AS id, confidence FROM signal WHERE kind = 'provider-flagged' ORDER BY 1",
      )
      .all();
  return { uow, clock, provider, sync, sort, marks };
}

describe("flagged mail", () => {
  it("stays protected as unknown until the account's flags are read, page by page", async () => {
    const { uow, clock, provider, sort, marks } = await setUp();
    unwrap(
      await uow.run((tx) => tx.repositories.messages.upsertMany([1, 2, 3].map((n) => mail(n)))),
    );
    unwrap(await sort());
    expect(marks()).toEqual([1, 2, 3].map((n) => ({ id: `msg-${n}`, confidence: 0.5 })));

    provider.deliver(mail(1, true), mail(2, true), mail(3, false));
    const flaggedIds = provider.flaggedIds.bind(provider);
    let calls = 0;
    provider.flaggedIds = async (page, signal) =>
      ++calls === 2 ? err(new Offline()) : flaggedIds(page, signal);
    const find = () =>
      new FindFlaggedMail({ uow, provider, clock, pause: async () => {} }).execute(request, never);

    expect((await find()).ok).toBe(false);
    expect(marks()).toHaveLength(3);
    unwrap(await find());
    expect(marks()).toEqual([1, 2].map((n) => ({ id: `msg-${n}`, confidence: 1 })));
    unwrap(await find());
    expect(calls).toBe(3);
  });

  it("says which account's flags cannot be read, keeps its mail protected, and clears on success", async () => {
    const { uow, clock, provider, sync, sort, marks } = await setUp();
    unwrap(await uow.run((tx) => tx.repositories.messages.upsertMany([mail(1)])));
    unwrap(await sort());
    unwrap(await uow.run((tx) => tx.repositories.cursors.set(WS_A, ACCOUNT_1, FIRST_SCAN_DONE)));
    const flaggedIds = provider.flaggedIds.bind(provider);
    let failure: ProviderError | undefined = new Offline();
    provider.flaggedIds = async (page, signal) =>
      failure ? err(failure) : flaggedIds(page, signal);
    const runner = new SyncRunner({
      uow,
      workspaceId: WS_A,
      clock,
      scans: { busy: () => false, latest: () => undefined, start: vi.fn() },
      syncFor: () => ({ execute: sync }) as unknown as RunIncrementalSync,
      classifyFor: () =>
        new ClassifyPending({
          uow,
          provider,
          classifier: createFakeClassifier(),
          clock,
          ...request,
        }),
      flaggedFor: () => new FindFlaggedMail({ uow, provider, clock, pause: async () => {} }),
      stateFor: () => ({ execute: async () => ok(undefined) }),
      resortFor: () => ({ execute: async () => ok(undefined) }),
      pastFor: () => ({ execute: async () => ok(undefined) }),
      flush: async () => undefined,
      onPastError: vi.fn(),
      onCrash: vi.fn(),
    });
    const told = vi.fn();
    runner.onChange(told);
    const attempt = async () => {
      told.mockClear();
      await runner.run(ACCOUNT_1, never, true);
      await runner.idle();
      return runner.status([ACCOUNT_1])[0]?.flagsUnread;
    };

    expect(await attempt()).toBe(false);
    failure = new ProviderFailed("refused");
    expect(await attempt()).toBe(true);
    // The change is announced after the sync's own two, so an open screen reads it.
    expect(told).toHaveBeenCalledTimes(3);
    expect(await attempt()).toBe(true);
    expect(marks()).toEqual([{ id: "msg-1", confidence: 0.5 }]);
    failure = undefined;
    expect(await attempt()).toBe(false);
  });

  it("protects sorted mail as soon as a sync sees its star, and keeps it on a blind rewrite", async () => {
    const { uow, provider, sync, sort, marks } = await setUp();
    provider.deliver(mail(1, false));
    unwrap(await sync());
    unwrap(await sort());
    expect(marks()).toEqual([]);

    provider.deliver(mail(1, true));
    unwrap(await sync());
    expect(marks()).toEqual([{ id: "msg-1", confidence: 1 }]);
    unwrap(await uow.run((tx) => tx.repositories.messages.upsertMany([mail(1)])));
    expect(unwrap(await uow.reads.messages.get(WS_A, mail(1).id)).flagged).toBe(true);
  });
});
