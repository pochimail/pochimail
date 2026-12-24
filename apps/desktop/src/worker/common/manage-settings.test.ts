// Guards: a settings patch overwriting fields it does not name, and a legacy stored row breaking the screen.

import { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { USER_LOCALES } from "@pochimail/ui/i18n/messages.ts";
import { expect, it } from "vitest";
import {
  type AppSettings,
  DEFAULT_APP_SETTINGS,
  SETTINGS_LOCALES,
  type SettingsStore,
} from "#shared/settings.ts";
import { settingsStoreContract } from "#test-support/settings-store-contract.ts";
import { createInMemorySettingsStore } from "#worker/settings/in-memory-settings-store.ts";
import { ManageSettings } from "./manage-settings.ts";

settingsStoreContract(createInMemorySettingsStore);

const WS = "ws-1" as WorkspaceId;
const RULES = [{ type: "newsletter" as const, since: "2026-12-01T00:00:00.000Z" }];

const legacyStore = (row: unknown): SettingsStore & { saved: () => unknown } => {
  let current = row;
  return {
    saved: () => current,
    get: async () => ({ ok: true, value: current as AppSettings }),
    save: async (_ws, settings) => {
      current = settings;
      return { ok: true, value: undefined };
    },
  };
};

// Guards: an old autonomy choice turning a rule on, or crashing settings.get.
it("a legacy autopilot row reads with no rule and every capability on", async () => {
  const settings = new ManageSettings({
    store: legacyStore({ autopilot: true, autonomy: "autopilot", notifications: false }),
  });
  const read = unwrap(await settings.get(WS));
  expect(read.rules).toEqual([]);
  expect(read.notifications).toBe(false);
  expect(Object.values(read.capabilities)).toEqual([true, true, true, true]);
});

// Guards: a damaged or forbidden stored rule (personal mail, no start date) being applied.
it("reads only well formed rules for a cleanup type, one per type", async () => {
  const newsletter = { type: "newsletter", since: "2026-12-02T00:00:00.000Z" };
  const settings = new ManageSettings({
    store: legacyStore({
      rules: [
        { type: "newsletter", since: "2026-12-01T00:00:00.000Z" },
        newsletter,
        { type: "personal", since: newsletter.since },
        { type: "transactional", since: newsletter.since },
        { type: "promotion" },
        { type: "notification", since: "yesterday" },
      ],
    }),
  });
  expect(unwrap(await settings.get(WS)).rules).toEqual([newsletter]);
});

// Guards: a later patch clearing an earlier one, or losing the chosen cadence on read-back.
it("persists the cadence and earlier patches across later patches", async () => {
  const settings = new ManageSettings({ store: createInMemorySettingsStore() });
  expect(
    unwrap(await settings.update(WS, { notifications: false, tidyCadence: "weekly" })),
  ).toMatchObject({ notifications: false, tidyCadence: "weekly" });
  expect(unwrap(await settings.get(WS))).toMatchObject({
    notifications: false,
    tidyCadence: "weekly",
  });
  expect(unwrap(await settings.update(WS, { tidyCadence: "on-request" }))).toMatchObject({
    notifications: false,
    tidyCadence: "on-request",
  });
});

it("updating a legacy row never persists an undefined field (guards a half-migrated row)", async () => {
  const store = legacyStore({ autopilot: false, notifications: true });
  await new ManageSettings({ store }).update(WS, { notifications: false });
  expect(store.saved()).toEqual({
    rules: [],
    capabilities: {
      "catch-what-matters": true,
      declutter: true,
      organize: true,
      "save-documents": true,
    },
    notifications: false,
    theme: DEFAULT_APP_SETTINGS.theme,
    locale: DEFAULT_APP_SETTINGS.locale,
    tidyCadence: DEFAULT_APP_SETTINGS.tidyCadence,
    aiModel: DEFAULT_APP_SETTINGS.aiModel,
    documentLayout: DEFAULT_APP_SETTINGS.documentLayout,
    documentFolders: DEFAULT_APP_SETTINGS.documentFolders,
  });
});

// Guards: a settings locale that the i18n catalogs cannot render, or a duplicated locale list drifting.
it("accepts exactly the shipped UI locales and falls back on anything else", async () => {
  expect(SETTINGS_LOCALES).toEqual(USER_LOCALES);
  const settings = new ManageSettings({ store: createInMemorySettingsStore() });
  for (const locale of USER_LOCALES) {
    const updated = unwrap(await settings.update(WS, { locale }));
    expect(updated.locale).toBe(locale);
  }
  const store = legacyStore({ locale: "de" });
  expect(unwrap(await new ManageSettings({ store }).get(WS)).locale).toBe(
    DEFAULT_APP_SETTINGS.locale,
  );
});

// Guards: two overlapping patches reading the same stale settings, so the later save undoes the earlier one.
it("overlapping patches both end up stored, whichever finishes first (guards a lost write)", async () => {
  const inner = createInMemorySettingsStore();
  let delayNextGet = true;
  const store: SettingsStore = {
    save: inner.save,
    get: async (ws) => {
      const read = await inner.get(ws);
      if (delayNextGet) {
        delayNextGet = false;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      return read;
    },
  };
  const settings = new ManageSettings({ store });

  await Promise.all([
    settings.update(WS, { notifications: false }),
    settings.update(WS, { rules: RULES }),
  ]);

  expect(unwrap(await settings.get(WS))).toMatchObject({
    notifications: false,
    rules: RULES,
  });
});

// Guards: one failed update leaving the queue stuck so no later save ever runs.
it("a failed update does not block the next one", async () => {
  const store = createInMemorySettingsStore();
  const settings = new ManageSettings({ store });
  store.faults.failWith(new StorageError(), { times: 1 });

  const failed = await settings.update(WS, { theme: "dark" });
  const next = await settings.update(WS, { theme: "light" });

  expect(failed.ok).toBe(false);
  expect(unwrap(next).theme).toBe("light");
});

// Guards: a read failure that is not a bad row (disk, lock) overwriting good settings with the defaults.
it("a read failure that is not a bad row leaves the stored settings alone", async () => {
  const store = createInMemorySettingsStore();
  await store.save(WS, { ...DEFAULT_APP_SETTINGS, rules: RULES });
  const settings = new ManageSettings({ store });
  store.faults.failWith(new StorageError(), { times: 1 });

  expect((await settings.update(WS, { theme: "dark" })).ok).toBe(false);
  expect(unwrap(await settings.get(WS)).rules).toEqual(RULES);
});

// Guards: folder rules lost on the next settings patch, or a damaged value breaking the Documents screen.
it("keeps the folder rules through other patches and reads a damaged value as none", async () => {
  const folders = { default: "/docs", kinds: { invoice: "/finance" } };
  const store = legacyStore({ documentFolders: folders });
  const settings = new ManageSettings({ store });
  await settings.update(WS, { notifications: false });
  expect(unwrap(await settings.get(WS)).documentFolders).toEqual(folders);
  const damaged = new ManageSettings({
    store: legacyStore({ documentFolders: { default: "", kinds: { pdf: "/x" } } }),
  });
  expect(unwrap(await damaged.get(WS)).documentFolders).toEqual(
    DEFAULT_APP_SETTINGS.documentFolders,
  );
});
