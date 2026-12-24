import { expect, type Locator, type Page, test } from "@playwright/test";
import { createPassphraseChoice } from "#main/storage-passphrase.ts";
import { launchApp } from "./app.ts";
import { COLOR_SCHEMES } from "./baselines.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";
import { settledPages, settledSection } from "./settled-pages.ts";
import { expectAccessible, expectKeyboardFocus } from "./test-support/accessibility.ts";

const POPUP = '[role="menu"], [role="dialog"]';

async function audit(page: Page, where: string, within?: string): Promise<void> {
  await expectAccessible(page, where, within);
  await expectKeyboardFocus(page, where);
}

async function auditPopups(page: Page, where: string): Promise<void> {
  const triggers = page.locator("[aria-haspopup]:visible:enabled");
  for (let index = 0; index < (await triggers.count()); index += 1) {
    const trigger = triggers.nth(index);
    const name = `${where}, popup ${index}`;
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(POPUP).first()).toBeVisible();
    await expectAccessible(page, name, POPUP);
    await page.keyboard.press("Escape");
    await expect.soft(trigger, `${name}: focus comes back`).toBeFocused();
  }
}

const APP_SCREENS = [
  ["overview", "overview.title"],
  ["cleanup", "nav.cleanUp"],
  ["type/newsletter", "section.allMoves"],
  ["documents", "documents.title"],
  ["activity", "activity.title"],
  ["settings", "settings.title"],
] as const;

const DIALOGS: readonly (readonly [route: string, opener: (page: Page) => Locator])[] = [
  [
    "overview",
    (page) =>
      page
        .getByRole("list", { name: copy("overview.glance.title") })
        .getByRole("button")
        .first(),
  ],
  ["documents", (page) => page.getByRole("button", { name: /^Save all \d+$/u })],
  [
    "settings",
    (page) =>
      page.getByRole("button", { name: new RegExp(`^${copy("accounts.remove")}:`, "u") }).first(),
  ],
];

async function auditDialogsAndPanels(page: Page, open: (route: string) => Promise<void>) {
  for (const [route, opener] of DIALOGS) {
    await open(`/${route}`);
    await opener(page).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectAccessible(page, `${route}, dialog`, POPUP);
    await expectKeyboardFocus(page, `${route}, dialog`);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await open("/type/newsletter");
  await settledSection(page);
  await page.locator("li[data-row]").first().getByRole("button").nth(1).click();
  await audit(page, "sender panel");
  await open("/documents");
  await page.getByRole("button", { name: /^Invoices \d/u }).click();
  await expect(page.getByText(copy("documents.details.newestFirst"))).toBeVisible();
  await audit(page, "document details");
}

for (const colorScheme of COLOR_SCHEMES) {
  // Guards: a first-run screen that fails WCAG AA, or that the keyboard or a screen reader cannot use, in this colour scheme.
  test(`first-run screens are accessible, ${colorScheme}`, async () => {
    const { page, open, close, problems } = await launchApp({ firstRun: true, colorScheme });
    try {
      await open("/connect");
      await expect(page.getByRole("button", { name: copy("connect.gmail") })).toBeVisible();
      await audit(page, "connect");
      await auditPopups(page, "connect");
      await walkToSetup(page);
      await audit(page, "setup");
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });

  // Guards: a screen, menu, dialog or tooltip of the connected app that fails WCAG AA or the keyboard in this colour scheme.
  test(`app screens are accessible, ${colorScheme}`, async () => {
    test.setTimeout(180_000);
    const { app, page, open, close, problems } = await launchApp({
      firstRun: true,
      scanPaceMs: FIRST_SCAN_PACE_MS,
      colorScheme,
    });
    try {
      await open("/connect");
      await walkToSetup(page);
      await startChecking(page);
      await waitForScan(page);
      for (const [route, ready] of APP_SCREENS) {
        await open(`/${route}`);
        await expect(
          route === "type/newsletter"
            ? page.getByRole("link", { name: copy(ready) })
            : page.getByRole("heading", { level: 1, name: copy(ready) }),
        ).toBeVisible();
        if (route === "documents") await settledPages(page);
        if (route === "type/newsletter") await settledSection(page);
        await audit(page, route);
        await auditPopups(page, route);
      }
      await page.getByRole("button", { name: copy("switcher.add") }).click();
      await expect(page.getByRole("dialog", { name: copy("connect.title") })).toBeVisible();
      await audit(page, "add account");
      await page.keyboard.press("Escape");
      await auditDialogsAndPanels(page, open);
      await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(720, 560);
      });
      await page.waitForFunction(() => innerWidth === 720);
      await open("/overview");
      await waitForScan(page);
      await audit(page, "narrow window");
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });

  // Guards: a required state (empty, error, signed out, paused) that fails WCAG AA in this colour scheme.
  test(`required states are accessible, ${colorScheme}`, async () => {
    const { page, open, close, problems } = await launchApp({ colorScheme });
    try {
      await open("/gallery");
      await expect(
        page.getByRole("heading", { level: 1, name: copy("devGallery.title") }),
      ).toBeVisible();
      const states = await page
        .locator('[data-gallery-entry^="state:"]')
        .evaluateAll((items) => items.map((item) => item.getAttribute("data-gallery-entry") ?? ""));
      expect(states.length).toBeGreaterThan(0);
      for (const id of states) await expectAccessible(page, id, `[data-gallery-entry="${id}"]`);
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });

  // Guards: a lock screen that fails WCAG AA or the keyboard, which keeps a person out of their own data.
  test(`unlock screen is accessible, ${colorScheme}`, async () => {
    const { choice } = await createPassphraseChoice("e2e passphrase");
    const { page, close, problems } = await launchApp({ colorScheme, storage: choice });
    try {
      await expect(page.getByRole("dialog")).toBeVisible();
      await audit(page, "unlock", POPUP);
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });

  // Guards: a first-launch protection choice that fails WCAG AA or the keyboard.
  test(`protection choice screens are accessible, ${colorScheme}`, async () => {
    test.skip(process.platform !== "linux", "Only Linux asks: macOS and Windows use the keychain.");
    const { page, close, problems } = await launchApp({ colorScheme, storage: "unchosen" });
    try {
      await expect(page.getByRole("dialog")).toBeVisible();
      await audit(page, "passphrase", POPUP);
      await page.getByRole("button", { name: copy("storage.unprotected.choose") }).click();
      await audit(page, "unprotected", POPUP);
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });
}
