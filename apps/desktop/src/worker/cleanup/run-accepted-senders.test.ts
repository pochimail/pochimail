// Guards: an accepted sender's run archiving mail it does not cover, moving it twice, or doing anything but archive it.
import { ActionId } from "@pochimail/actions/ids";
import { type Command, inverseOf } from "@pochimail/actions/model/action";
import type { AcceptedSender } from "@pochimail/actions/policies/accepted-senders";
import { UndoAction } from "@pochimail/actions/use-cases/undo-action";
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { makeDerived } from "@pochimail/classification/testing/samples";
import { Offline } from "@pochimail/kernel/errors";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { createLogger, type LogRecord } from "@pochimail/logger/logger";
import { createFakeTimer } from "@pochimail/testing/fake-timer";
import { makeIncomingMessage } from "@pochimail/testing/fixtures";
import type { DomainEventType } from "@pochimail/workflows/events";
import { describe, expect, it, vi } from "vitest";
import { ManageSettings } from "#worker/common/manage-settings.ts";
import { createFixtureAdapters } from "#worker/fixture-adapters.ts";
import { replayPendingActions } from "./pending-actions.ts";
import { wireAcceptedSenders } from "./run-accepted-senders.ts";

const DAY = 86_400_000;
const START = Date.parse("2026-06-01T00:00:00.000Z");
const SENDER = "weekly@news.test";

interface Mail {
  readonly from?: string;
  readonly daysAfterAccept?: number;
  readonly confidence?: number;
  readonly category?: "newsletter" | "promotion" | "personal" | "transactional";
  readonly invoice?: boolean;
  readonly opened?: boolean;
  readonly account?: number;
  readonly important?: boolean;
}

const world = async () => {
  const records: LogRecord[] = [];
  const logger = createLogger({ sink: { write: (record) => records.push(record) } });
  const base = await createFixtureAdapters({
    scale: "small",
    timer: createFakeTimer(),
    logger,
    classifier: createFakeClassifier(),
    newJobId: () => "job-1",
  });
  const { uow, workspaceId } = base;
  const accounts = unwrap(await uow.reads.accounts.list(workspaceId)).map((a) => a.id);
  const at = { now: START };
  const clock = { now: () => new Date(at.now) };
  const settings = new ManageSettings({ store: base.settings });
  const sent: Command[] = [];
  const provider = { offline: false, during: async () => {} };
  const providerFor: typeof base.providerFor = (account) => ({
    ...base.providerFor(account),
    applyCommands: async (commands) => {
      await provider.during();
      if (provider.offline) return { ok: false, error: new Offline() };
      sent.push(...commands);
      return ok(commands.map((command) => ({ command, inverse: inverseOf(command) })));
    },
  });
  let n = 0;
  const receive = async (mail: Mail = {}): Promise<MessageId> => {
    n += 1;
    const accountId = accounts[mail.account ?? 0] as AccountId;
    const from = mail.from ?? SENDER;
    const message = makeIncomingMessage(n, {
      id: `rule-msg-${n}` as MessageId,
      workspaceId,
      accountId,
      from,
      opened: mail.opened ?? false,
      savedCount: 0,
      receivedAt: new Date(START + (mail.daysAfterAccept ?? 1) * DAY + n).toISOString(),
    });
    const category = mail.category ?? "newsletter";
    unwrap(
      await uow.run(async (tx) => {
        const { messages, derived, senders } = tx.repositories;
        unwrap(await messages.upsertMany([message]));
        unwrap(await messages.setCategory(workspaceId, message.id, category));
        if (mail.invoice)
          unwrap(
            await tx.repositories.signals.replaceForMessages(
              workspaceId,
              [message.id],
              [
                {
                  schemaVersion: 1,
                  workspaceId,
                  messageId: message.id,
                  kind: "has-document",
                  confidence: 0.9,
                  detectedAt: message.receivedAt,
                },
              ],
            ),
          );
        if (mail.important)
          unwrap(
            await senders.upsert({
              schemaVersion: 1,
              workspaceId,
              accountId,
              address: from,
              messageCount: 3,
              openedCount: 0,
              repliedCount: 9,
              lastMessageAt: message.receivedAt,
            }),
          );
        return derived.save(
          makeDerived(n, {
            workspaceId,
            accountId,
            messageId: message.id,
            category,
            confidence: mail.confidence ?? 0.95,
          }),
        );
      }),
    );
    return message.id;
  };
  const senderOf = async (id: MessageId) => {
    const { accountId, senderHash } = unwrap(await uow.reads.messages.get(workspaceId, id));
    return { accountId, senderHash };
  };
  const accept = async (id: MessageId, mode: AcceptedSender["mode"] = "archive") => {
    const since = clock.now().toISOString();
    unwrap(await settings.acceptSender(workspaceId, { ...(await senderOf(id)), since, mode }));
  };
  const stop = async (id: MessageId) => {
    unwrap(await settings.stopSender(workspaceId, await senderOf(id)));
  };
  const accepted = async (mail: Mail = {}, mode: AcceptedSender["mode"] = "archive") => {
    const before = await receive({ ...mail, daysAfterAccept: -1 });
    await accept(before, mode);
    return before;
  };
  const later = (days: number) => {
    at.now = START + days * DAY;
  };
  const refresh = vi.fn(async (_account: AccountId) => true);
  const handlers = new Map<DomainEventType, () => void>();
  const timer = createFakeTimer();
  const scanning = new Set<AccountId>();
  const scan = { ended: Promise.resolve() };
  const wire = (ready = Promise.resolve()) =>
    wireAcceptedSenders({
      workspaceId,
      clock,
      ids: { next: (prefix) => `${prefix}_${crypto.randomUUID()}` },
      uow,
      providerFor,
      onQueued: () => {},
      bus: {
        subscribe: (type, handler) => {
          handlers.set(type, () => void (handler as () => void)());
          return () => void handlers.delete(type);
        },
      },
      settings,
      scans: { busy: (id) => scanning.has(id), idle: () => scan.ended },
      signals: { refresh },
      flush: async () => {},
      ready,
      timer,
      logger,
    });
  const run = async () => {
    const runner = wire();
    await runner.idle();
    await runner.stop();
  };
  const replay = () =>
    replayPendingActions({ workspaceId, clock, logger, uow, providerFor, settings });
  const moved = () => sent.flatMap((command) => command.messageIds).sort();
  const entries = async () =>
    unwrap(await uow.reads.actionLog.list(workspaceId, { limit: 1000 })).items.filter(
      (entry) => !entry.idempotencyKey.startsWith("demo-"),
    );
  return {
    ...{ uow, workspaceId, accounts, settings, sent, moved, records, provider, providerFor },
    entries,
    ...{
      receive,
      accept,
      accepted,
      stop,
      later,
      run,
      wire,
      replay,
      refresh,
      handlers,
      timer,
      scanning,
      scan,
      clock,
    },
  };
};

describe("archiving for accepted senders", () => {
  it("does nothing without an accepted sender", async () => {
    const w = await world();
    await w.receive();
    w.later(30);
    await w.run();
    expect(w.sent).toEqual([]);
    expect(w.refresh).not.toHaveBeenCalled();
  });

  it("archives that sender's mail since the press, whatever its age, in one automatic batch", async () => {
    const w = await world();
    await w.accepted();
    const covered = [await w.receive(), await w.receive({ category: "promotion" })];
    await w.receive({ from: "shop@deals.test" });
    w.later(1.5);
    await w.run();
    expect(w.sent.map((c) => c.kind)).toEqual(["archive"]);
    expect(w.moved()).toEqual(covered.sort());
    const [entry] = await w.entries();
    expect(entry?.batchId?.startsWith("rule_")).toBe(true);
  });

  it("leaves an unsubscribed sender alone up to day 5, then archives all since the press", async () => {
    const w = await world();
    await w.accepted({}, "watch");
    const early = await w.receive({ daysAfterAccept: 4 });
    w.later(4.5);
    await w.run();
    expect(w.sent).toEqual([]);
    const late = await w.receive({ daysAfterAccept: 6 });
    w.later(6.5);
    await w.run();
    expect(w.moved()).toEqual([early, late].sort());
    const next = await w.receive({ daysAfterAccept: 7 });
    w.later(7.5);
    await w.run();
    expect(w.moved()).toEqual([early, late, next].sort());
    expect(w.sent.every((command) => command.kind === "archive")).toBe(true);
  });

  it.each([
    ["personal", { category: "personal" as const }],
    ["unsure", { confidence: 0.59 }],
    ["an invoice", { category: "transactional" as const, invoice: true }],
  ])("leaves mail that is %s and archives the rest", async (_name, mail) => {
    const w = await world();
    await w.accepted();
    const rest = await w.receive({ confidence: 0.6 });
    await w.receive(mail);
    w.later(2);
    await w.run();
    expect(w.moved()).toEqual([rest]);
  });

  it("leaves a sender the user keeps", async () => {
    const w = await world();
    const id = await w.accepted();
    await w.receive();
    const { senderHash, accountId } = unwrap(await w.uow.reads.messages.get(w.workspaceId, id));
    unwrap(
      await w.uow.run((tx) =>
        tx.repositories.keepRules.save({
          schemaVersion: 1,
          workspaceId: w.workspaceId,
          accountId,
          senderHash,
          ruleType: "manual",
          createdAt: w.clock.now().toISOString(),
        }),
      ),
    );
    w.later(30);
    await w.run();
    expect(w.sent).toEqual([]);
  });

  it("covers one account only", async () => {
    const w = await world();
    expect(w.accounts.length).toBeGreaterThan(1);
    await w.accepted();
    await w.receive({ account: 1 });
    w.later(2);
    await w.run();
    expect(w.sent).toEqual([]);
  });

  it("moves at most 500 emails per sender per run", async () => {
    const w = await world();
    await w.accepted();
    for (let n = 0; n < 600; n += 1) await w.receive();
    w.later(2);
    await w.run();
    expect(w.moved()).toHaveLength(500);
    await w.run();
    expect(w.moved()).toHaveLength(600);
  });

  it("never archives again what the user undid", async () => {
    const w = await world();
    await w.accepted();
    const id = await w.receive();
    w.later(2);
    await w.run();
    const [entry] = await w.entries();
    const account = unwrap(
      await w.uow.reads.accounts.get(w.workspaceId, w.accounts[0] as AccountId),
    );
    unwrap(
      await new UndoAction({
        uow: w.uow,
        provider: w.providerFor(account),
        clock: w.clock,
        ids: { next: (prefix) => `${prefix}_undo` },
      }).execute(
        { workspaceId: w.workspaceId, actionId: unwrap(ActionId(entry?.actionId ?? "")) },
        new AbortController().signal,
      ),
    );
    await w.run();
    expect(w.sent.map((c) => c.kind)).toEqual(["archive", "unarchive"]);
    expect(w.moved()).toEqual([id, id]);
  });

  it("leaves new mail after Stop, even when Stop comes during a run", async () => {
    const w = await world();
    const first = await w.accepted();
    const second = await w.accepted({ from: "daily@deals.test" });
    const moved = await w.receive();
    await w.receive({ from: "daily@deals.test" });
    w.later(2);
    w.provider.during = async () => {
      await w.stop(first);
      await w.stop(second);
    };
    await w.run();
    await w.receive();
    await w.run();
    expect(w.moved()).toEqual([moved]);
  });

  it("applies a move queued offline at replay only while its sender stays accepted", async () => {
    for (const [change, expected] of [
      ["kept", 1],
      ["stopped", 0],
      ["accepted again", 0],
    ] as const) {
      const w = await world();
      const before = await w.accepted();
      await w.receive();
      w.later(2);
      w.provider.offline = true;
      await w.run();
      w.provider.offline = false;
      if (change !== "kept") await w.stop(before);
      w.later(3);
      if (change === "accepted again") await w.accept(before);
      await w.replay();
      expect(w.sent, change).toHaveLength(expected);
    }
  });

  it("acts only on accounts whose signals were just refreshed and are not being scanned", async () => {
    const w = await world();
    await w.accepted();
    await w.receive();
    w.later(2);
    w.refresh.mockResolvedValueOnce(false);
    await w.run();
    w.scanning.add(w.accounts[0] as AccountId);
    await w.run();
    expect(w.sent).toEqual([]);
    w.scanning.clear();
    await w.run();
    expect(w.sent).toHaveLength(1);
  });

  it("runs after a scan, a sync and daily, one run at a time", async () => {
    const w = await world();
    await w.accepted();
    let active = 0;
    let most = 0;
    let gate = Promise.resolve();
    w.refresh.mockImplementation(async () => {
      most = Math.max(most, ++active);
      await gate;
      active -= 1;
      return true;
    });
    const runner = w.wire();
    await runner.idle();
    const perRun = 1;
    for (const [times, trigger] of [
      () => w.handlers.get("ScanCompleted")?.(),
      () => w.handlers.get("SyncCompleted")?.(),
      () => w.timer.advance(DAY),
    ].entries()) {
      trigger();
      await runner.idle();
      expect(w.refresh).toHaveBeenCalledTimes(perRun * (times + 2));
    }
    const before = w.refresh.mock.calls.length;
    let release = () => {};
    gate = new Promise((resolve) => {
      release = resolve;
    });
    w.handlers.get("ScanCompleted")?.();
    await vi.waitFor(() => expect(active).toBe(1));
    w.handlers.get("SyncCompleted")?.();
    await new Promise((resolve) => setImmediate(resolve));
    release();
    await runner.idle();
    expect(most).toBe(1);
    expect(w.refresh).toHaveBeenCalledTimes(before + 2 * perRun);
    await runner.stop();
    expect(w.handlers.size).toBe(0);
  });

  it("waits for the scan that reported completion to end, then runs one pass", async () => {
    // Guards: the pass after a scan finding its account still busy and archiving nothing, or running once per report.
    const w = await world();
    const account = w.accounts[0] as AccountId;
    await w.accepted();
    await w.receive();
    w.later(2);
    w.scanning.add(account);
    const runner = w.wire();
    await runner.idle();
    let end = () => {};
    const reportWhileScanning = () => {
      w.scanning.add(account);
      w.scan.ended = new Promise((resolve) => {
        end = resolve;
      });
      w.handlers.get("ScanCompleted")?.();
    };
    reportWhileScanning();
    w.handlers.get("ScanCompleted")?.();
    end();
    await runner.idle();
    // Another scan started while waiting: its own report brings the next pass.
    expect(w.refresh).not.toHaveBeenCalled();
    reportWhileScanning();
    w.handlers.get("ScanCompleted")?.();
    // Long enough for a pass that did not wait to read the account as busy.
    await new Promise((resolve) => setImmediate(resolve));
    expect(w.refresh).not.toHaveBeenCalled();
    w.scanning.clear();
    end();
    await runner.idle();
    expect(w.refresh).toHaveBeenCalledTimes(1);
    expect(w.sent).toHaveLength(1);
    await runner.stop();
  });

  it("can run again after the start it waits for failed", async () => {
    const w = await world();
    const runner = w.wire(Promise.reject(new Error("not ready")));
    await runner.idle();
    w.handlers.get("ScanCompleted")?.();
    await runner.idle();
    const failure = {
      level: "error",
      message: "accepted senders not archived (Error)",
      fields: {},
    };
    expect(w.records).toEqual([failure, failure]);
    await runner.stop();
  });

  it("logs nothing but a count", async () => {
    const w = await world();
    await w.accepted();
    await w.receive();
    w.later(2);
    await w.run();
    expect(w.records).toEqual([
      { level: "info", message: "accepted senders archived", fields: { count: 1 } },
    ]);
  });
});
