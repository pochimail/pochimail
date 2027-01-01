import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { startChecking, waitForScan, walkToSetup } from "./onboarding.ts";

const SCAN_PACE_MS = 200;

// Guards: a screen of the first-run path that throws, a scan bar that is not app-wide, a second scan bar, a Pause/Resume that does not reach the scan, or a done line with no way to check again.
test("a new user gets from the first step to the first finished scan, and can pause and resume it", async () => {
  const running = await launchApp({
    firstRun: true,
    demoBadge: true,
    scanPaceMs: SCAN_PACE_MS,
  });
  const { page } = running;
  const line = page.locator('[data-slot="scan-status-line"]');
  const bar = page.getByRole("progressbar", { name: copy("scan.line.reading") });
  try {
    await test.step("First step", async () => {
      await expect(
        page.getByRole("heading", { level: 1, name: copy("welcome.headline") }),
      ).toBeVisible();
      await expect(page.locator('[data-slot="demo-badge"]')).toBeVisible();
      await expect(page.locator('[data-slot="demo-badge"]')).toHaveText(copy("app.demo"));
    });
    await test.step("Connect the fixture accounts, then Setup", () => walkToSetup(page));
    await test.step("The status line reads and holds the only progress bar", async () => {
      await startChecking(page);
      await page.evaluate(() => {
        const seen: number[] = [];
        Object.assign(window, { barValues: seen });
        new MutationObserver(() => {
          const value = document
            .querySelector('[role="progressbar"]')
            ?.getAttribute("aria-valuenow");
          if (value) seen.push(Number(value));
        }).observe(document.body, { attributes: true, childList: true, subtree: true });
      });
      await expect(line).toHaveAttribute("data-status", "scanning");
      await expect(line.getByRole("progressbar")).toBeVisible();
      await expect(page.getByRole("progressbar")).toHaveCount(1);
      await expect(line).toContainText(/\d/);
    });
    await test.step("The progress stays while navigating", async () => {
      await page.getByRole("link", { name: copy("settings.title") }).click();
      await expect(
        page.getByRole("heading", { level: 1, name: copy("settings.title") }),
      ).toBeVisible();
      await expect(bar).toBeVisible();
      await page.getByRole("link", { name: copy("overview.title") }).click();
      await expect(bar).toBeVisible();
      await expect(page.getByRole("progressbar")).toHaveCount(1);
    });
    await test.step("Pause holds the scan, Resume carries it on", async () => {
      await page.getByRole("button", { name: copy("scan.line.pause") }).click();
      await expect(line).toHaveAttribute("data-status", "paused");
      await expect(page.getByRole("progressbar", { name: copy("scan.line.paused") })).toBeVisible();
      await page
        .getByRole("main")
        .getByRole("button", { name: copy("scan.line.resume") })
        .click();
      await expect(line).toHaveAttribute("data-status", "scanning");
    });
    await test.step("The status line says when the scan is done and offers to check again", async () => {
      await waitForScan(page);
      await expect(bar).toBeHidden();
      const shortcut = process.platform === "darwin" ? "⌘R" : "Ctrl+R";
      const again = line.getByRole("button", { name: copy("scan.line.checkAgain") });
      await expect(again).toContainText(shortcut);
      await running.app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()[0]?.setContentSize(800, 700);
      });
      await expect(again).toBeVisible();
      await expect(again.locator("kbd")).toBeHidden();
      const values = await page.evaluate(
        () => (window as unknown as { barValues: number[] }).barValues,
      );
      expect(values).toEqual([...values].sort((a, b) => a - b));
    });
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: the Setup title appearing or disappearing with focus moves the Start button, so a press on its edge misses it.
test("pressing elsewhere on Setup does not move the Start button", async () => {
  const running = await launchApp({ firstRun: true });
  const { page } = running;
  try {
    await walkToSetup(page);
    const start = page.getByRole("button", { name: copy("setup.start") });
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeFocused();
    const before = await start.boundingBox();
    await page.mouse.click(4, 4);
    await expect(heading).not.toBeFocused();
    expect(await start.boundingBox()).toEqual(before);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: Sonner's runtime stylesheet blocked by the strict CSP (style-src 'self'), which leaves every toast unstyled.
test("toast styles apply under the strict CSP", async () => {
  const running = await launchApp();
  const { page } = running;
  try {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const toastRules = await page.evaluate(
      () =>
        [...document.styleSheets, ...document.adoptedStyleSheets].filter((sheet) =>
          [...sheet.cssRules].some(
            (rule) =>
              rule instanceof CSSStyleRule && rule.selectorText.includes("data-sonner-toast"),
          ),
        ).length,
    );
    expect(toastRules).toBeGreaterThan(0);
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});

// Guards: the first step or Setup needing a scroll, or scrolling sideways, in a short 1024×768 window.
test("the first step and Setup fit a 1024×768 window without scrolling", async () => {
  const running = await launchApp({ firstRun: true, size: { width: 1024, height: 768 } });
  const { page } = running;
  const scrolls = () =>
    page.evaluate(() => {
      const root = document.querySelector("#root") ?? document.documentElement;
      const scroller = document.scrollingElement ?? document.documentElement;
      return {
        down: Math.max(
          root.scrollHeight - root.clientHeight,
          scroller.scrollHeight - scroller.clientHeight,
        ),
        sideways: scroller.scrollWidth - scroller.clientWidth,
      };
    });
  try {
    await expect(
      page.getByRole("heading", { level: 1, name: copy("welcome.headline") }),
    ).toBeVisible();
    expect(await scrolls()).toEqual({ down: 0, sideways: 0 });
    await walkToSetup(page);
    await expect(page.getByRole("button", { name: copy("setup.start") })).toBeInViewport({
      ratio: 1,
    });
    expect(await scrolls()).toEqual({ down: 0, sideways: 0 });
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
