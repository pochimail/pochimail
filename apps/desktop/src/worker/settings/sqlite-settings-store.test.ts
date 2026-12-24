// Guards: a settings store that passes in memory but loses, mixes up or fails to read what the database holds, and a corrupt row blocking every later save.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStorage } from "@pochimail/db/open-storage";
import { createSqliteSettingsRepository } from "@pochimail/db/sqlite-settings-repository";
import type { Storage } from "@pochimail/db/storage";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_APP_SETTINGS } from "#shared/settings.ts";
import { settingsStoreContract } from "#test-support/settings-store-contract.ts";
import { ManageSettings } from "#worker/common/manage-settings.ts";
import { createSqliteSettingsStore } from "./sqlite-settings-store.ts";

const dirs: string[] = [];
const opened: Storage[] = [];
afterEach(() => {
  for (const storage of opened.splice(0)) storage.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const freshStorage = (): Storage => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-settings-"));
  dirs.push(dir);
  const storage = unwrap(openStorage(join(dir, "pochimail.db"), Buffer.alloc(32, 3)));
  opened.push(storage);
  return storage;
};

const RULES = [{ type: "newsletter" as const, since: "2026-12-01T00:00:00.000Z" }];

settingsStoreContract(() => createSqliteSettingsStore(freshStorage()));

it("a legacy row reads through normalizeSettings (guards normalizeSettings only, not a database migration)", async () => {
  const storage = freshStorage();
  const workspace = "ws-1" as WorkspaceId;
  unwrap(
    await createSqliteSettingsRepository(storage).save(workspace, {
      autopilot: true,
      notifications: false,
    }),
  );
  expect(unwrap(await createSqliteSettingsStore(storage).get(workspace))).toMatchObject({
    rules: [],
    notifications: false,
    theme: "system",
    locale: null,
  });
});

it("a corrupt row reads as the defaults without a write and is replaced by the next update (guards one bad row blocking settings saves or the screen for good)", async () => {
  const storage = freshStorage();
  const workspace = "ws-1" as WorkspaceId;
  storage.writer
    .prepare("INSERT INTO settings (workspace_id, data) VALUES (?, ?)")
    .run(workspace, "{not json");
  const warn = vi.fn();
  const logger = { warn, child: () => logger } as unknown as Logger;
  const settings = new ManageSettings({ store: createSqliteSettingsStore(storage), logger });

  expect(unwrap(await settings.get(workspace))).toEqual(DEFAULT_APP_SETTINGS);
  expect(unwrap(await settings.get(workspace))).toEqual(DEFAULT_APP_SETTINGS);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(
    storage.writer.prepare("SELECT data FROM settings WHERE workspace_id = ?").get(workspace),
  ).toEqual({ data: "{not json" });
  const updated = unwrap(await settings.update(workspace, { rules: RULES }));

  expect(updated).toEqual({ ...DEFAULT_APP_SETTINGS, rules: RULES });
  expect(unwrap(await settings.get(workspace))).toEqual(updated);
});

// Guards: a row saved with the removed Motion and Scenes settings failing to load, or carrying them into the next save.
it("a row with the removed motion and scenes keys loads and the next update drops them", async () => {
  const storage = freshStorage();
  const workspace = "ws-1" as WorkspaceId;
  unwrap(
    await createSqliteSettingsRepository(storage).save(workspace, {
      ...DEFAULT_APP_SETTINGS,
      theme: "dark",
      motion: "reduced",
      scenes: false,
    }),
  );
  const logger = { warn: vi.fn(), child: () => logger } as unknown as Logger;
  const settings = new ManageSettings({ store: createSqliteSettingsStore(storage), logger });

  expect(unwrap(await settings.get(workspace))).toEqual({ ...DEFAULT_APP_SETTINGS, theme: "dark" });
  unwrap(await settings.update(workspace, { notifications: false }));
  expect(
    storage.writer.prepare("SELECT data FROM settings WHERE workspace_id = ?").get(workspace),
  ).toEqual({ data: expect.not.stringMatching(/"motion"|"scenes"/) });
});
