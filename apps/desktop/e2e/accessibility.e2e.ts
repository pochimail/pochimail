import { expect, type Locator, type Page, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { COLOR_SCHEMES } from "./baselines.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";
import { settledDocuments, settledSection } from "./settled-pages.ts";
import { expectAccessible, expectKeyboardFocus } from "./test-support/accessibility.ts";

const POPUP = '[role="menu"], [role="dialog"]';

async function audit(page: Page, where: string, within?: string): Promise<void> {
  await expectAccessible(page, where, within);
  await expectKeyboardFocus(page, where);
}

async function auditPopups(page: Page, where: string, within = "body"): Promise<void> {
  const triggers = page.locator(within).locator("[aria-haspopup]:visible:enabled");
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
  ["cleanup?move=newsletter", "type.newsletter"],
  ["documents", "documents.title"],
  ["connections", "connections.title"],
  ["connections?tab=orders", "connections.title"],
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
  ["documents", (page) => page.getByRole("button", { name: /^Save [\d,]+ documents$/u })],
  ["activity", (page) => page.getByRole("button", { name: /^Archived [\d,]+ emails/u })],
  [
    "settings",
    (page) =>
      page.getByRole("button", { name: new RegExp(`^${copy("accounts.remove")}:`, "u") }).first(),
  ],
  ["settings", (page) => page.getByRole("button", { name: copy("erase.open") })],
];

async function auditDialog(page: Page, where: string, opener: Locator) {
  await opener.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectAccessible(page, where, POPUP);
  await expectKeyboardFocus(page, where);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function auditToast(page: Page, open: (route: string) => Promise<void>) {
  await open("/settings");
  await page
    .getByRole("button", { name: new RegExp(`^${copy("accounts.remove")}:`, "u") })
    .first()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: copy("accounts.remove.confirm") })
    .click();
  const region = page.getByRole("region", { name: copy("settings.notifications") });
  await expect(region.and(page.locator('[aria-live="polite"]')).locator("li")).toBeVisible();
  await expectAccessible(page, "toast", "[data-sonner-toaster]");
}

async function auditDialogsAndPanels(page: Page, open: (route: string) => Promise<void>) {
  for (const [route, opener] of DIALOGS) {
    await open(`/${route}`);
    await auditDialog(page, `${route}, dialog`, opener(page));
  }
  await open("/cleanup?move=newsletter");
  await settledSection(page);
  await page.locator("li[data-row]").first().getByRole("button").nth(1).click();
  await audit(page, "sender panel");
  await open("/documents?kind=other");
  await settledDocuments(page);
  await audit(page, "other documents");
}

for (const colorScheme of COLOR_SCHEMES) {
  // Guards: a first-run screen that fails WCAG AA, or that the keyboard or a screen reader cannot use, in this colour scheme.
  test(`first-run screens are accessible, ${colorScheme}`, async () => {
    const { page, open, close, problems } = await launchApp({ firstRun: true, colorScheme });
    try {
      await open("/connect");
      await expect(
        page.getByRole("button", { name: copy("connect.provider", { provider: "Gmail" }) }),
      ).toBeVisible();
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
          route === "cleanup?move=newsletter"
            ? page.getByRole("dialog", { name: copy(ready) })
            : page.getByRole("heading", { level: 1, name: copy(ready) }),
        ).toBeVisible();
        if (route === "documents") await settledDocuments(page);
        if (route === "cleanup?move=newsletter") await settledSection(page);
        await audit(page, route);
        // Behind a panel the page is inert, so only the panel's popups can be opened.
        await auditPopups(page, route, route.includes("move=") ? '[role="dialog"]' : undefined);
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
      await auditToast(page, open);
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });

  // Guards: a hide-pictures dialog that fails WCAG AA or the keyboard.
  test(`hide pictures dialog is accessible, ${colorScheme}`, async () => {
    const { page, open, close, problems } = await launchApp({ documents: 1000, colorScheme });
    try {
      await open("/documents?kind=other");
      const hide = page.getByRole("button", { name: /^Hide [\d,]+ small pictures?$/u });
      await auditDialog(page, "hide pictures dialog", hide);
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
}
