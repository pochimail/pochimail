import { RefreshSignals } from "@pochimail/classification/use-cases/refresh-signals";
import { GetMailboxProfile } from "@pochimail/cleanup/use-cases/get-mailbox-profile";
import { GetOverview } from "@pochimail/cleanup/use-cases/get-overview";
import { ok, unwrap } from "@pochimail/kernel/result";
import { makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender } from "../test-support/harness.ts";

const MESSAGES = 100_000;
const SENDERS = 2_000;
const DAY_MS = 86_400_000;
/** About a second on a developer machine; the coverage run on CI is slower, and the per-message reads it guards against took 15 s. */
const CI_LIMIT_MS = 2_500;
const NOW = new Date("2026-03-01T00:00:00.000Z");

/** 100k decided messages over 90 days, with stored signals for about half of them. */
async function seedMailbox() {
  const h = harness();
  unwrap(
    await h.uow.run(async (tx) => {
      await tx.repositories.accounts.save(makeAccount());
      return ok(undefined);
    }),
  );
  await put(
    h,
    Array.from({ length: MESSAGES }, (_, i) =>
      mail(i + 1, {
        from: sender(i % SENDERS),
        receivedAt: new Date(NOW.getTime() - (i % 90) * DAY_MS).toISOString(),
        hasListUnsubscribe: i % 5 !== 4,
      }),
    ),
  );
  const { writer } = h.storage;
  const at = NOW.toISOString();
  writer.transaction(() => {
    writer
      .prepare(
        `UPDATE message SET category = CASE (rowid % 5) WHEN 0 THEN 'personal' WHEN 1 THEN 'newsletter'
           WHEN 2 THEN 'promotion' WHEN 3 THEN 'notification' ELSE 'transactional' END WHERE workspace_id = ?`,
      )
      .run(WS_A);
    writer
      .prepare(
        "INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at) SELECT workspace_id, id, account_id, category, 'seed', 0.9, 'test', ? FROM message WHERE workspace_id = ?",
      )
      .run(at, WS_A);
    writer
      .prepare(
        "INSERT INTO thread (workspace_id, id, account_id, message_ids, last_message_at) SELECT workspace_id, thread_id, account_id, json_array(id), received_at FROM message WHERE workspace_id = ?",
      )
      .run(WS_A);
    const signal = writer.prepare(
      "INSERT INTO signal (workspace_id, message_id, kind, confidence, detected_at, reason_code) SELECT workspace_id, id, ?, ?, ?, '' FROM message WHERE workspace_id = ? AND category = ? AND rowid % ? = 0",
    );
    signal.run("needs-reply", 0.8, at, WS_A, "personal", 2);
    signal.run("important-sender", 0.9, at, WS_A, "personal", 3);
    signal.run("time-sensitive", 0.6, at, WS_A, "transactional", 4);
    signal.run("has-document", 0.9, at, WS_A, "newsletter", 5);
    signal.run("old-never-opened", 0.95, at, WS_A, "promotion", 1);
  })();
  return h;
}

const milliseconds = async (run: () => Promise<unknown>) => {
  const start = performance.now();
  await run();
  return performance.now() - start;
};

describe("a mailbox of 100k messages", () => {
  // Guards: an Overview that reads facts message by message (13 s at this size) instead of counting stored signals in SQL.
  it("loads the Overview in about a second, not the 15 s of one read per message", async () => {
    const h = await seedMailbox();
    const overview = new GetOverview({ uow: h.uow, clock: { now: () => NOW } });
    const samples: number[] = [];
    let figures = unwrap(await overview.execute(WS_A));
    for (let i = 0; i < 3; i++) {
      samples.push(
        await milliseconds(async () => (figures = unwrap(await overview.execute(WS_A)))),
      );
    }
    const ms = samples.sort((a, b) => a - b)[1] as number;
    process.stderr.write(`[overview, ${MESSAGES} messages] load ${ms.toFixed(0)} ms\n`);

    expect(figures.scanned).toBe(MESSAGES);
    expect(figures.waiting + figures.important).toBeGreaterThan(0);
    expect(ms).toBeLessThan(CI_LIMIT_MS);
  }, 300_000);

  // Guards: a dashboard read that scans the mailbox once per type or per month, or walks every message.
  it("loads the mailbox over time in about a second, from one aggregate", async () => {
    const h = await seedMailbox();
    const { writer } = h.storage;
    writer
      .prepare(
        `UPDATE message SET received_at = strftime('%Y-%m-%dT%H:%M:%fZ', ?, '-' || (rowid % 1000) || ' days'),
           archived = CASE WHEN rowid % 7 = 0 THEN 1 END, trashed = CASE WHEN rowid % 11 = 0 THEN 1 END
         WHERE workspace_id = ?`,
      )
      .run(NOW.toISOString(), WS_A);
    const profile = new GetMailboxProfile({ uow: h.uow, clock: { now: () => NOW } });
    const samples: number[] = [];
    let result = unwrap(await profile.execute(WS_A));
    for (let i = 0; i < 3; i++) {
      samples.push(await milliseconds(async () => (result = unwrap(await profile.execute(WS_A)))));
    }
    const ms = samples.sort((a, b) => a - b)[1] as number;
    process.stderr.write(`[mailbox profile, ${MESSAGES} messages] load ${ms.toFixed(0)} ms\n`);
    const plan = writer
      .prepare(
        `EXPLAIN QUERY PLAN SELECT m.category AS category, substr(m.received_at, 1, 7) AS month, count(*) AS emails,
             coalesce(sum(CASE WHEN (m.archived IS 1 OR m.trashed IS 1) THEN 1 ELSE 0 END), 0) AS handled
           FROM message m JOIN derived d ON d.workspace_id = m.workspace_id AND d.message_id = m.id
           WHERE m.workspace_id = ? AND m.account_id IN (?) GROUP BY m.category, month`,
      )
      .all(WS_A, makeAccount().id) as { detail: string }[];
    process.stderr.write(`[mailbox profile plan] ${plan.map((row) => row.detail).join(" | ")}\n`);

    expect(result.categories.reduce((sum, row) => sum + row.emails, 0)).toBe(MESSAGES);
    expect(result.categories.every((row) => row.monthly.length === result.months.length)).toBe(
      true,
    );
    expect(ms).toBeLessThan(CI_LIMIT_MS);
  }, 300_000);

  // Guards: a refresh that reads facts message by message or rewrites every message each day, which would stall the worker.
  it("refreshes the signals page by page, and a day later writes only the mail that crossed an age", async () => {
    const h = await seedMailbox();
    let now = NOW;
    const refresh = new RefreshSignals({
      uow: h.uow,
      clock: { now: () => now },
      pause: async () => {},
    });
    const request = { workspaceId: WS_A, accountId: makeAccount().id };
    const never = { aborted: false, addEventListener() {}, removeEventListener() {} };
    const pass = async (label: string) => {
      let changed = 0;
      const ms = await milliseconds(async () => {
        changed = unwrap(await refresh.execute(request, never)).changed;
      });
      process.stderr.write(
        `[refresh, ${MESSAGES} messages] ${label} ${ms.toFixed(0)} ms, ${changed} messages rewritten\n`,
      );
      return changed;
    };

    expect(await pass("first pass, signals re-detected")).toBeGreaterThan(0);
    now = new Date(NOW.getTime() + DAY_MS);
    const nextDay = await pass("a day later");
    expect(nextDay).toBeGreaterThan(0);
    expect(nextDay).toBeLessThan(MESSAGES / 10);
    expect(await pass("same day again")).toBe(0);
  }, 600_000);
});
