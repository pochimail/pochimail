import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import type { AccountId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { createLogger } from "@pochimail/logger/logger";
import type { DomainEventOf } from "@pochimail/workflows/events";
import { describe, expect, it, vi } from "vitest";
import { ACCOUNT, makeAdapters, scanned } from "#worker/test-support/cleanup-ipc-harness.ts";
import { wireSignals } from "./wire-signals.ts";

const DAY = 86_400_000;

describe("keeping the stored signals current", () => {
  // Guards: Overview figures that stay as detected while mail ages, or that differ from the totals of the sections they open, days after a scan.
  it("days after a scan the attention figures equal the sections' totals once the daily refresh has run", async () => {
    const { adapters, timer } = await makeAdapters();
    const shifted = { ms: 0 };
    const moved = {
      ...adapters,
      clock: { now: () => new Date(adapters.clock.now().getTime() + shifted.ms) },
    };
    const { client, close } = await scanned(moved);
    const figures = async () => {
      const { waiting, deadlines, important } = await client.call("overview.get", {});
      return { waiting, deadlines, important };
    };
    const sections = async () => {
      const totals = { waiting: 0, deadlines: 0, important: 0 };
      const waiting = new Set<string>();
      for (const review of ["waiting", "deadlines", "important"] as const)
        for (const type of EMAIL_TYPES) {
          const page = await client.call("review.senders", { accountIds: [ACCOUNT], type, review });
          if (review === "waiting") for (const item of page.items) waiting.add(item.senderKey);
          else totals[review] += page.total;
        }
      return { ...totals, waiting: waiting.size };
    };

    const fresh = await figures();
    expect(fresh.waiting + fresh.deadlines).toBeGreaterThan(0);
    expect(fresh).toEqual(await sections());

    shifted.ms = 30 * DAY;
    timer.advance(DAY);
    await vi.waitFor(async () =>
      expect(await figures()).toEqual({ ...fresh, waiting: 0, deadlines: 0 }),
    );
    expect(await figures()).toEqual(await sections());
    close();
  });

  // Guards: two refreshes of one account at once, a daily run during a scan, and a refresh that outlives the worker.
  it("runs one refresh per account, leaves a scanning account to the daily run, and stops on request", async () => {
    const { adapters, timer } = await makeAdapters();
    const seeded = await scanned(adapters);
    await seeded.app.stop();
    seeded.close();
    const { reads } = adapters.uow;
    const decided = unwrap(
      await reads.signalFacts.listDecided(
        adapters.workspaceId,
        ACCOUNT as AccountId,
        undefined,
        1000,
      ),
    );
    const signalsOf = async () =>
      unwrap(await reads.signals.listForMessages(adapters.workspaceId, decided));
    const before = await signalsOf();
    expect(before.length).toBeGreaterThan(0);

    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let walks = 0;
    const { signalFacts } = reads;
    const uow = {
      ...adapters.uow,
      reads: {
        ...reads,
        signalFacts: {
          ...signalFacts,
          listDecided: async (...args: Parameters<typeof signalFacts.listDecided>) => {
            walks += 1;
            await gate;
            return signalFacts.listDecided(...args);
          },
        },
      },
    };
    let scanning = true;
    let onScanCompleted: (event: DomainEventOf<"ScanCompleted">) => void = () => undefined;
    const refresh = wireSignals({
      bus: {
        subscribe: (_type, handler) => {
          onScanCompleted = handler as typeof onScanCompleted;
          return () => undefined;
        },
      },
      uow,
      clock: { now: () => new Date(adapters.clock.now().getTime() + 30 * DAY) },
      scans: { busy: () => scanning },
      workspaceId: adapters.workspaceId,
      adapters: { timer, logger: createLogger({ sink: { write: () => {} } }) },
    });
    timer.advance(DAY);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(walks).toBe(0);

    scanning = false;
    timer.advance(DAY);
    await vi.waitFor(() => expect(walks).toBe(1));
    onScanCompleted({
      id: "evt-1",
      type: "ScanCompleted",
      version: 1,
      workspaceId: adapters.workspaceId,
      occurredAt: "2026-04-01T00:00:00.000Z",
      payload: { accountId: ACCOUNT as AccountId, processed: 1 },
    });
    expect(walks).toBe(1);

    const stopped = refresh.stop();
    release();
    await stopped;
    expect(walks).toBe(1);
    expect(await signalsOf()).toEqual(before);
  });

  // Guards: stop() or idle() returning while the refresh the worker's start began is still looking up the accounts, so the database closes under it.
  it("idle and stop wait for the refresh the worker's start began", async () => {
    const { adapters, timer } = await makeAdapters();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const order: string[] = [];
    let lookupStarted: () => void = () => undefined;
    const started = new Promise<void>((resolve) => {
      lookupStarted = resolve;
    });
    const { accounts } = adapters.uow.reads;
    const uow = {
      ...adapters.uow,
      reads: {
        ...adapters.uow.reads,
        accounts: {
          ...accounts,
          list: async (...args: Parameters<typeof accounts.list>) => {
            lookupStarted();
            await gate;
            order.push("accounts listed");
            return accounts.list(...args);
          },
        },
      },
    };
    const refresh = wireSignals({
      bus: { subscribe: () => () => undefined },
      uow,
      clock: adapters.clock,
      scans: { busy: () => false },
      workspaceId: adapters.workspaceId,
      adapters: { timer, logger: createLogger({ sink: { write: () => {} } }) },
    });
    const stopped = refresh.stop().then(() => order.push("stopped"));
    await started;
    await new Promise((resolve) => setImmediate(resolve));
    expect(order).toEqual([]);

    release();
    await stopped;
    expect(order).toEqual(["accounts listed", "stopped"]);
  });
});
