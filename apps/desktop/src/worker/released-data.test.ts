// Guards: settings or queued work written by a released build that the current app resets, drops or cannot read.
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { openStorage } from "@pochimail/db/open-storage";
import { createSqliteJobQueue } from "@pochimail/db/sqlite-job-queue";
import { createSqliteUnitOfWork } from "@pochimail/db/sqlite-unit-of-work";
import { unwrap } from "@pochimail/kernel/result";
import { workspaceIdSchema } from "@pochimail/kernel/schemas";
import { parseDomainEvent } from "@pochimail/workflows/events";
import { expect, it } from "vitest";
import { createSqliteSettingsStore } from "#worker/settings/sqlite-settings-store.ts";

it("loads the settings, queued job and pending outbox written by v1.0.0", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-released-"));
  const path = join(dir, "pochimail.db");
  const dbSources = dirname(createRequire(import.meta.url).resolve("@pochimail/db/migrator"));
  copyFileSync(join(dbSources, "fixtures", "released-v18.db"), path);
  const storage = unwrap(openStorage(path, Buffer.alloc(32, 18)));
  try {
    const workspaceId = workspaceIdSchema.parse("w1");
    const settings = unwrap(await createSqliteSettingsStore(storage).get(workspaceId));
    expect(settings).toMatchObject({
      notifications: false,
      theme: "dark",
      locale: "ja",
      tidyCadence: "weekly",
      aiModel: "example-model-1b",
      documentLayout: { perAccount: true, byKind: false, bySender: true, byYear: false },
      documentFolders: { default: "/example/documents", kinds: { invoice: "/example/invoices" } },
    });
    expect(settings.senders.map((sender) => sender.mode)).toEqual(["watch", "archive", "failed"]);

    const clock = { now: () => new Date() };
    const queued = unwrap(
      await createSqliteJobQueue(storage, clock).claim(["scan.retry"], {
        aborted: false,
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
    );
    expect(queued?.payload).toEqual({ stage: 2, item: { ids: ["m1", "m2"] } });

    const { outboxStore } = createSqliteUnitOfWork(storage, clock);
    const [scan, action, job] = unwrap(await outboxStore.pending(10)).map((record) => record.entry);
    expect(scan?.kind === "event" && parseDomainEvent(scan.event)?.type).toBe("ScanCompleted");
    expect(action?.kind === "event" && parseDomainEvent(action.event)?.type).toBe("ActionApplied");
    expect(job).toMatchObject({
      kind: "job",
      workspaceId,
      job: { type: "scan.retry", payload: { stage: 1, item: { ids: ["m3"] } } },
    });
  } finally {
    storage.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
