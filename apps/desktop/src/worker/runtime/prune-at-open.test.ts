// Guards: the app never pruning, so delivered outbox rows and finished jobs grow forever.
import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  startRuntimeHarness,
} from "#test-support/accounts-runtime-harness.ts";

const DAY_MS = 24 * 60 * 60 * 1000;

const deliveredRow = (workspace: string, ageDays: number): string =>
  `INSERT INTO outbox (kind, workspace_id, payload, delivered_at)
   VALUES ('event', '${workspace}', '{}', '${new Date(Date.now() - ageDays * DAY_MS).toISOString()}')`;

const doneJob = (id: string, ageDays: number): string =>
  `INSERT INTO job (id, workspace_id, type, payload, idempotency_key, state, finished_ms)
   VALUES ('${id}', 'seed', 't', '{}', '${id}', 'done', ${Date.now() - ageDays * DAY_MS})`;

afterEach(closeHarnesses);

describe("opening the database", () => {
  it("deletes what finished more than 7 days ago and keeps what is newer", async () => {
    const harness = await startRuntimeHarness({
      seed: [
        deliveredRow("old", 8),
        deliveredRow("recent", 6),
        doneJob("old", 8),
        doneJob("recent", 6),
      ],
    });
    await eventually(() => {
      expect(harness.sql("SELECT workspace_id FROM outbox")).toEqual([{ workspace_id: "recent" }]);
      expect(harness.sql("SELECT id FROM job")).toEqual([{ id: "recent" }]);
    });
  });
});
