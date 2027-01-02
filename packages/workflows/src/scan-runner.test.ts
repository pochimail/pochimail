import { createInMemoryAccounts } from "@pochimail/accounts/testing/in-memory-accounts";
import { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import type { RunScan, RunScanOutcome } from "@pochimail/workflows/use-cases/run-scan";
import { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import { describe, expect, it, vi } from "vitest";
import type { WorkflowUnitOfWork } from "./ports/unit-of-work.ts";

type Execute = RunScan["execute"];

const WS_A = "ws-a" as WorkspaceId;
const ACCOUNT_1 = "acc-1" as AccountId;

const setup = async (execute: Execute, onCrash: (cause: unknown) => void = () => {}) => {
  const accounts = createInMemoryAccounts();
  await accounts.uow.run((tx) =>
    tx.repositories.accounts.save({
      schemaVersion: 1,
      id: ACCOUNT_1,
      workspaceId: WS_A,
      provider: "gmail",
      address: "owner@example.com",
      connectedAt: "2026-01-01T00:00:00.000Z",
      grantedScopes: [],
    }),
  );
  const uow = accounts.uow as unknown as WorkflowUnitOfWork;
  let jobs = 0;
  let minutes = 0;
  const clock = { now: () => new Date(Date.UTC(2026, 0, 1, 0, minutes++)) };
  const scanFor = vi.fn(() => ({ execute }) as unknown as RunScan);
  const runner = new ScanRunner({
    timer: { set: () => () => {} },
    uow,
    workspaceId: WS_A,
    clock,
    newJobId: () => `job-${++jobs}`,
    scanFor,
    onCrash,
  });
  return { runner, scanFor };
};

describe("ScanRunner", () => {
  it("two starts for one account that arrive together make one job and one run (guards a double click scanning twice)", async () => {
    const execute = vi.fn<Execute>(async () => ok({ status: "completed", processed: 1 }));
    const { runner, scanFor } = await setup(execute);
    const [first, second] = await Promise.all([runner.start(ACCOUNT_1), runner.start(ACCOUNT_1)]);
    await runner.idle();
    expect(first).toEqual(second);
    expect(scanFor).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it("answers with a job before what it waits for has ended, and runs only afterwards (guards a start call that times out behind a long sync)", async () => {
    const execute = vi.fn<Execute>(async () => ok({ status: "completed", processed: 1 }));
    const { runner } = await setup(execute);
    let release: () => void = () => {};
    const after = new Promise<void>((resolve) => {
      release = resolve;
    });
    const started = await runner.start(ACCOUNT_1, { after });
    expect(started.ok).toBe(true);
    for (let tick = 0; tick < 20; tick += 1) await undefined;
    expect(execute).not.toHaveBeenCalled();
    expect(runner.busy(ACCOUNT_1)).toBe(true);
    release();
    await runner.idle();
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it.each(["cancel", "stopAccount"] as const)(
    "%s on a job still waiting ends it at once and reads nothing (guards an account removal hung behind a long sync)",
    async (how) => {
      const execute = vi.fn<Execute>(async () => ok({ status: "completed", processed: 1 }));
      const { runner, scanFor } = await setup(execute);
      const started = await runner.start(ACCOUNT_1, { after: new Promise(() => {}) });
      if (!started.ok) throw started.error;
      if (how === "cancel") runner.cancel(started.value.jobId);
      else await runner.stopAccount(ACCOUNT_1);
      await runner.idle();
      expect(runner.latest(ACCOUNT_1)).toBe("cancelled");
      expect(scanFor).not.toHaveBeenCalled();
    },
  );

  it("pause then resume on a job still waiting keeps it waiting (guards a resume reading alongside the sync)", async () => {
    const execute = vi.fn<Execute>(async () => ok({ status: "completed", processed: 1 }));
    const { runner } = await setup(execute);
    let release: () => void = () => {};
    const after = new Promise<void>((resolve) => {
      release = resolve;
    });
    const started = await runner.start(ACCOUNT_1, { after });
    if (!started.ok) throw started.error;
    runner.pause(started.value.jobId);
    await runner.idle();
    expect(runner.latest(ACCOUNT_1)).toBe("paused");
    runner.resume(started.value.jobId);
    for (let tick = 0; tick < 20; tick += 1) await undefined;
    expect(execute).not.toHaveBeenCalled();
    expect(runner.latest(ACCOUNT_1)).toBe("running");
    release();
    await runner.idle();
    expect(execute).toHaveBeenCalledTimes(1);
    expect(runner.latest(ACCOUNT_1)).toBe("completed");
  });

  it("resume right after pause waits for the paused run to settle, so two runs never overlap and both carry the job's start (guards two runs advancing one cursor, and a check counting new mail from its resume)", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const starts: (number | undefined)[] = [];
    const startedAt: (string | undefined)[] = [];
    const execute: Execute = async (request) => {
      starts.push(request.processedBefore);
      startedAt.push(request.startedAt);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      const first = starts.length === 1;
      if (first) await gate;
      inFlight -= 1;
      const outcome: RunScanOutcome = first
        ? { status: "paused", processed: 5 }
        : { status: "completed", processed: 9 };
      return ok(outcome);
    };
    const { runner } = await setup(execute);
    const started = await runner.start(ACCOUNT_1);
    if (!started.ok) throw started.error;
    await vi.waitFor(() => expect(starts).toHaveLength(1));
    runner.pause(started.value.jobId);
    runner.resume(started.value.jobId);
    release();
    await runner.idle();
    expect(maxInFlight).toBe(1);
    expect(starts).toEqual([0, 5]);
    expect(startedAt).toEqual(["2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z"]);
  });

  it("a failed run can be started again and does not block the account (guards a stuck failed job)", async () => {
    let calls = 0;
    const execute: Execute = async () => {
      calls += 1;
      return calls === 1 ? err(new StorageError()) : ok({ status: "completed", processed: 1 });
    };
    const { runner } = await setup(execute);
    const first = await runner.start(ACCOUNT_1);
    await runner.idle();
    const second = await runner.start(ACCOUNT_1);
    await runner.idle();
    expect(first.ok && second.ok && first.value.jobId !== second.value.jobId).toBe(true);
    expect(calls).toBe(2);
  });

  it("reports a run that crashed (guards a scan failing with no trace)", async () => {
    const crash = new TypeError("broken");
    const onCrash = vi.fn();
    const { runner } = await setup(async () => {
      throw crash;
    }, onCrash);
    await runner.start(ACCOUNT_1);
    await runner.idle();
    expect(onCrash.mock.calls).toEqual([[crash]]);
  });

  it("an unknown account is NotFound and leaves no job behind (guards a phantom job for a missing account)", async () => {
    const { runner, scanFor } = await setup(async () => ok({ status: "completed", processed: 0 }));
    const missing = await runner.start("acc-missing" as AccountId);
    expect(missing.ok).toBe(false);
    expect(scanFor).not.toHaveBeenCalled();
  });
});
