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
const SENDER = {
  accountId: "acc-1",
  senderHash: "hash-1",
  since: "2026-12-01T00:00:00.000Z",
  mode: "watch" as const,
};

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

// Guards: an old autonomy choice or kind rule turning into something that acts, or crashing settings.get.
it("a legacy autopilot row reads with no accepted sender", async () => {
  const settings = new ManageSettings({
    store: legacyStore({
      autopilot: true,
      rules: [{ type: "newsletter", since: SENDER.since }],
      notifications: false,
    }),
  });
  const read = unwrap(await settings.get(WS));
  expect(read.senders).toEqual([]);
  expect(read.notifications).toBe(false);
});

// Guards: a damaged stored sender (no sender, no start date, unknown mode) being acted on.
it("reads only well formed senders, one per account and sender", async () => {
  const settings = new ManageSettings({
    store: legacyStore({
      senders: [
        { ...SENDER, mode: "archive" },
        SENDER,
        { ...SENDER, senderHash: "" },
        { ...SENDER, accountId: undefined },
        { ...SENDER, senderHash: "hash-2", since: "yesterday" },
        { ...SENDER, senderHash: "hash-3", mode: "delete" },
      ],
    }),
  });
  expect(unwrap(await settings.get(WS)).senders).toEqual([SENDER]);
});

// Guards: a second press moving the start date, or Stop and account removal taking other senders with them.
it("accepts a sender once, and stops or forgets only what is named", async () => {
  const settings = new ManageSettings({ store: createInMemorySettingsStore() });
  const other = { ...SENDER, senderHash: "hash-2" };
  const elsewhere = { ...SENDER, accountId: "acc-2" };
  for (const sender of [SENDER, other, elsewhere]) await settings.acceptSender(WS, sender);
  await settings.acceptSender(WS, { ...SENDER, since: "2027-01-01T00:00:00.000Z" });
  expect(unwrap(await settings.get(WS)).senders).toEqual([SENDER, other, elsewhere]);
  expect(unwrap(await settings.stopSender(WS, SENDER)).senders).toEqual([other, elsewhere]);
  expect(unwrap(await settings.forgetAccount(WS, "acc-1")).senders).toEqual([elsewhere]);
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
    senders: [],
    notifications: false,
    theme: DEFAULT_APP_SETTINGS.theme,
    locale: DEFAULT_APP_SETTINGS.locale,
    tidyCadence: DEFAULT_APP_SETTINGS.tidyCadence,
    aiModel: DEFAULT_APP_SETTINGS.aiModel,
    documentLayout: DEFAULT_APP_SETTINGS.documentLayout,
    documentFolders: DEFAULT_APP_SETTINGS.documentFolders,
    labelFolders: DEFAULT_APP_SETTINGS.labelFolders,
  });
});

// Guards: one account's answer about folders erasing another's, or outliving its account.
it("keeps each account's answer about label folders until that account is removed", async () => {
  const settings = new ManageSettings({ store: createInMemorySettingsStore() });
  unwrap(await settings.update(WS, { labelFolders: { acc_1: false } }));
  unwrap(await settings.update(WS, { labelFolders: { acc_2: true } }));
  expect(unwrap(await settings.get(WS)).labelFolders).toEqual({ acc_1: false, acc_2: true });
  unwrap(await settings.forgetAccount(WS, "acc_1"));
  expect(unwrap(await settings.get(WS)).labelFolders).toEqual({ acc_2: true });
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
    settings.acceptSender(WS, SENDER),
  ]);

  expect(unwrap(await settings.get(WS))).toMatchObject({
    notifications: false,
    senders: [SENDER],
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
  await store.save(WS, { ...DEFAULT_APP_SETTINGS, senders: [SENDER] });
  const settings = new ManageSettings({ store });
  store.faults.failWith(new StorageError(), { times: 1 });

  expect((await settings.update(WS, { theme: "dark" })).ok).toBe(false);
  expect(unwrap(await settings.get(WS)).senders).toEqual([SENDER]);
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
