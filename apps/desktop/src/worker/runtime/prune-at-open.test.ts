// Guards: the app never pruning, so queue tables grow forever, or a failed prune breaking startup.
import { pruneStorage } from "@pochimail/db/prune";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  closeHarnesses,
  eventually,
  startRuntimeHarness,
} from "#test-support/accounts-runtime-harness.ts";

vi.mock("@pochimail/db/prune", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@pochimail/db/prune")>();
  return { pruneStorage: vi.fn(actual.pruneStorage) };
});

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

  it("still starts when pruning rejects, and logs it", async () => {
    vi.mocked(pruneStorage).mockRejectedValueOnce(new Error("disk"));
    const harness = await startRuntimeHarness();
    expect(await harness.client.call("accounts.list")).toEqual([]);
    await eventually(() => {
      expect(harness.logs.join()).toContain("old queue rows not pruned");
    });
  });
});
