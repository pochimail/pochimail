// Guards: Autopilot moving mail no accepted rule covers, moving it twice, or doing anything but archive it.
import { ActionId } from "@pochimail/actions/ids";
import { type Command, inverseOf } from "@pochimail/actions/model/action";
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
import { wireRules } from "./run-rules.ts";

const DAY = 86_400_000;
const START = Date.parse("2026-06-01T00:00:00.000Z");

interface Mail {
  readonly from?: string;
  readonly daysAfterAccept?: number;
  readonly confidence?: number;
  readonly category?: "newsletter" | "promotion" | "personal";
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
    const from = mail.from ?? "weekly@news.test";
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
              vip: true,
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
  const accept = async (type: "newsletter" | "promotion" = "newsletter") => {
    unwrap(await settings.acceptRule(workspaceId, type, clock.now()));
  };
  const later = (days: number) => {
    at.now = START + days * DAY;
  };
  const refresh = vi.fn(async (_account: AccountId) => true);
  const handlers = new Map<DomainEventType, () => void>();
  const timer = createFakeTimer();
  const scanning = new Set<AccountId>();
  const wire = (ready = Promise.resolve()) =>
    wireRules({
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
      scans: { busy: (id) => scanning.has(id) },
      signals: { refresh },
      flush: async () => {},
      ready,
      timer,
      logger,
    });
  const run = async () => {
    const rules = wire();
    await rules.idle();
    await rules.stop();
  };
  const replay = () =>
    replayPendingActions({ workspaceId, clock, logger, uow, providerFor, settings });
  const moved = () => sent.flatMap((command) => command.messageIds).sort();
  const ruleEntries = async () =>
    unwrap(await uow.reads.actionLog.list(workspaceId, { limit: 1000 })).items.filter(
      (entry) => !entry.idempotencyKey.startsWith("demo-"),
    );
  return {
    ...{ uow, workspaceId, accounts, settings, sent, moved, records, provider, providerFor },
    ruleEntries,
    ...{ receive, accept, later, run, wire, replay, refresh, handlers, timer, scanning, clock },
  };
};

describe("applying accepted rules", () => {
  it("does nothing without an accepted rule", async () => {
    const w = await world();
    await w.receive();
    w.later(30);
    await w.run();
    expect(w.sent).toEqual([]);
    expect(w.refresh).not.toHaveBeenCalled();
  });

  it("archives what the rule covers, in one batch marked as its own, and only that type", async () => {
    const w = await world();
    await w.accept();
    const covered = [await w.receive(), await w.receive()];
    await w.receive({ category: "promotion", from: "shop@deals.test" });
    w.later(30);
    await w.run();
    expect(w.sent.map((c) => c.kind)).toEqual(["archive"]);
    expect(w.moved()).toEqual(covered.sort());
    const log = await w.ruleEntries();
    expect(log.every((entry) => entry.batchId?.startsWith("rule_newsletter_"))).toBe(true);
  });

  it("leaves out each email that is unsure for a rule without refusing the rest", async () => {
    const w = await world();
    await w.accept();
    const sure = await w.receive({ confidence: 0.9 });
    await w.receive({ confidence: 0.89 });
    w.later(30);
    await w.run();
    expect(w.moved()).toEqual([sure]);
  });

  it("acts only on mail received after acceptance and at least 7 days old", async () => {
    const w = await world();
    await w.receive({ daysAfterAccept: -1 });
    await w.accept();
    const old = await w.receive({ daysAfterAccept: 2 });
    await w.receive({ daysAfterAccept: 24 });
    w.later(30);
    await w.run();
    expect(w.moved()).toEqual([old]);
  });

  it.each([
    ["personal", { category: "personal" as const, from: "friend@home.test" }],
    ["protected", { important: true, from: "boss@work.test" }],
    ["from a sender whose mail is opened", { opened: true, from: "read@news.test" }],
  ])("leaves mail that is %s", async (_name, mail) => {
    const w = await world();
    await w.accept();
    await w.receive(mail);
    w.later(30);
    await w.run();
    expect(w.sent).toEqual([]);
  });

  it("leaves a kept sender's mail", async () => {
    const w = await world();
    await w.accept();
    const id = await w.receive();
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

  it("moves at most 500 emails per rule per run, across accounts", async () => {
    const w = await world();
    expect(w.accounts.length).toBeGreaterThan(1);
    await w.accept();
    for (let n = 0; n < 300; n += 1) await w.receive({ account: 0 });
    for (let n = 0; n < 300; n += 1) await w.receive({ account: 1 });
    w.later(30);
    await w.run();
    expect(w.moved()).toHaveLength(500);
    await w.run();
    expect(w.moved()).toHaveLength(600);
  });

  it("never archives again what the user undid", async () => {
    const w = await world();
    await w.accept();
    const id = await w.receive();
    w.later(30);
    await w.run();
    const [entry] = await w.ruleEntries();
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

  it("stops at the next batch once the rule is removed", async () => {
    const w = await world();
    await w.accept();
    const first = await w.receive({ account: 0 });
    await w.receive({ account: 1 });
    w.later(30);
    w.provider.during = async () => {
      unwrap(await w.settings.update(w.workspaceId, { rules: [] }));
    };
    await w.run();
    expect(w.moved()).toEqual([first]);
  });

  it("applies a batch queued offline at replay only while its rule stays accepted", async () => {
    for (const [change, expected] of [
      ["kept", 1],
      ["removed", 0],
      ["accepted again", 0],
    ] as const) {
      const w = await world();
      await w.accept();
      await w.receive();
      w.later(30);
      w.provider.offline = true;
      await w.run();
      w.provider.offline = false;
      if (change !== "kept") unwrap(await w.settings.update(w.workspaceId, { rules: [] }));
      w.later(31);
      if (change === "accepted again") await w.accept();
      await w.replay();
      expect(w.sent, change).toHaveLength(expected);
    }
  });

  it("acts only on accounts whose signals were just refreshed and are not being scanned", async () => {
    const w = await world();
    await w.accept();
    await w.receive();
    w.later(30);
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
    await w.accept();
    let active = 0;
    let most = 0;
    let gate = Promise.resolve();
    w.refresh.mockImplementation(async () => {
      most = Math.max(most, ++active);
      await gate;
      active -= 1;
      return true;
    });
    const rules = w.wire();
    await rules.idle();
    const perRun = w.accounts.length;
    for (const [times, trigger] of [
      () => w.handlers.get("ScanCompleted")?.(),
      () => w.handlers.get("SyncCompleted")?.(),
      () => w.timer.advance(DAY),
    ].entries()) {
      trigger();
      await rules.idle();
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
    await rules.idle();
    expect(most).toBe(1);
    expect(w.refresh).toHaveBeenCalledTimes(before + 2 * perRun);
    await rules.stop();
    expect(w.handlers.size).toBe(0);
  });

  it("can run again after the start it waits for failed", async () => {
    const w = await world();
    const rules = w.wire(Promise.reject(new Error("not ready")));
    await rules.idle();
    w.handlers.get("ScanCompleted")?.();
    await rules.idle();
    expect(w.records.map((record) => record.level)).toEqual(["error", "error"]);
    await rules.stop();
  });

  it("logs nothing but a count", async () => {
    const w = await world();
    await w.accept();
    await w.receive();
    w.later(30);
    await w.run();
    expect(w.records).toEqual([
      { level: "info", message: "accepted rules applied", fields: { count: 1 } },
    ]);
  });
});
