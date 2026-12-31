import { expect, type Locator, type Page, test } from "@playwright/test";
import { t } from "@pochimail/ui/i18n/format.ts";
import { launchApp, type RunningApp } from "./app.ts";
import { copy } from "./copy.ts";
import { FIRST_SCAN_PACE_MS, startChecking, waitForScan, walkToSetup } from "./onboarding.ts";
import { announcements, listenForAnnouncements } from "./test-support/announcements.ts";
import { expectDialogSpoken } from "./test-support/dialog.ts";

async function scanned(): Promise<RunningApp> {
  const running = await launchApp({ firstRun: true, scanPaceMs: FIRST_SCAN_PACE_MS });
  await running.open("/connect");
  await walkToSetup(running.page);
  await startChecking(running.page);
  await waitForScan(running.page);
  return running;
}

const heard = (page: Page, said: RegExp) =>
  expect
    .poll(async () => (await announcements(page)).join("\n"), { message: `announces ${said}` })
    .toMatch(said);

async function headingsInTree(page: Page): Promise<string[]> {
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send("Accessibility.getFullAXTree");
  await session.detach();
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const found: string[] = [];
  const walk = (id: string) => {
    const node = byId.get(id);
    if (node === undefined) return;
    if (!node.ignored && node.role?.value === "heading") found.push(String(node.name?.value));
    for (const child of node.childIds ?? []) walk(child);
  };
  if (nodes[0] !== undefined) walk(nodes[0].nodeId);
  return found;
}

// Guards: a first launch read out of order, without its heading, its step or its button.
test("first launch reads its heading, step, promise and button in order", async () => {
  const { page, open, close, problems } = await launchApp({ firstRun: true });
  try {
    await open("/connect");
    await expect(page.getByRole("main")).toMatchAriaSnapshot(`
      - main:
        - heading "Connect your email" [level=1]
        - paragraph: Step 1 of 2
        - status:
          - paragraph: /stays on this computer/
        - button "Connect Gmail"
        - button "Choose provider"
    `);
    await expect(page.getByRole("main").getByRole("list", { name: /Step/ })).toHaveCount(0);
    await walkToSetup(page);
    await expect(page.getByRole("main")).toMatchAriaSnapshot(`
      - main:
        - heading "Connected." [level=1]
        - paragraph: Step 2 of 2
        - status
        - button "Read my mailbox"
    `);
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: a screen reader that reads the Overview in another order than the screen shows it.
test("Overview reads in the order it shows, wide and narrow", async () => {
  const { app, page, open, close, problems } = await launchApp();
  try {
    const [plan, waiting, mailbox, connections] = (
      [
        "overview.plan.title",
        "overview.wait.title",
        "overview.mailbox.title",
        "connections.title",
      ] as const
    ).map((key) => copy(key));
    for (const [width, height, order] of [
      [1280, 800, [plan, waiting, mailbox, connections]],
      [720, 560, [waiting, plan, mailbox, connections]],
    ] as const) {
      await app.evaluate(
        ({ BrowserWindow }, size) => {
          BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height);
        },
        { width, height },
      );
      await page.waitForFunction((width) => innerWidth === width, width);
      await open("/overview");
      await expect.poll(() => headingsInTree(page)).toEqual([copy("overview.title"), ...order]);
    }
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: a move or an undo that happens in silence, or that reads a stale plan after saying it is done.
test("Clean up announces a move and its undo, here and from Activity", async () => {
  const { page, open, close, problems } = await scanned();
  try {
    await open("/type/promotion");
    const move = page.getByRole("button", { name: /^Move [\d,]+ emails? to the Trash$/u });
    await expect(move).toBeEnabled();
    await listenForAnnouncements(page);
    await move.click();
    await expect(page.getByText(/^Done: \d+ emails? moved/u)).toBeFocused();
    await heard(page, /Moving \d+ of \d+ emails/u);
    await expect(move).toHaveCount(0);
    const said = await announcements(page);
    const done = said.findIndex((text) => text.startsWith("Done:"));
    expect(said.slice(done + 1).filter((text) => /^Move /u.test(text))).toEqual([]);
    await listenForAnnouncements(page);
    await page.getByRole("button", { name: copy("section.undo") }).click();
    await heard(page, /Undone: \d+ emails are back/u);

    await open("/activity");
    const undo = page.getByRole("button", { name: copy("section.undo"), exact: true }).first();
    await expect(undo).toBeVisible();
    await listenForAnnouncements(page);
    await undo.click();
    await heard(page, /Put back \d+ emails/u);
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: an answer to Pochi's question that happens in silence, or that drops the keyboard on the page.
test("Overview announces what a press did and keeps the keyboard with it", async () => {
  const { page, open, close, problems } = await launchApp();
  try {
    await open("/overview");
    const press = page.getByRole("button", { name: /^Unsubscribe and archive \d+ emails…$/u });
    await expect(press).toBeEnabled();
    await listenForAnnouncements(page);
    await press.press("Enter");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^Unsubscribe and archive \d+$/u })
      .press("Enter");
    await heard(page, /Unsubscribed from .+\. \d+ emails archived\./u);
    const sentence = page.locator('[data-slot="masthead-say"]');
    await expect(sentence).toBeFocused();
    await listenForAnnouncements(page);
    await page.getByRole("button", { name: copy("overview.asked.undo") }).press("Enter");
    await heard(page, /Put back \d+ emails/u);
    await expect(sentence).toBeFocused();
    await listenForAnnouncements(page);
    await page.getByRole("button", { name: copy("overview.ask.keep") }).press("Enter");
    await heard(page, /Kept .+\./u);
    await expect(sentence).toBeFocused();
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: Activity tiles or days with no meaning, an action's sheet without a title, or focus lost when it closes.
test("Activity names its tiles and days, and a row's sheet says its title and gives focus back", async () => {
  const { page, open, close, problems } = await launchApp();
  try {
    await open("/activity");
    await expect(page.getByRole("main")).toMatchAriaSnapshot(`
      - main:
        - heading "Activity" [level=1]
        - group "Show":
          - button /^Archived [\\d,]+$/
          - button /^Trash [\\d,]+$/
          - button /^Unsubscribed [\\d,]+$/
        - heading /\\w{3} \\d+/ [level=2]
        - list:
          - listitem:
            - button /emails|senders/
    `);
    const row = page.getByRole("button", { name: /^Archived [\d,]+ emails/u }).first();
    await expectDialogSpoken(page, row, /^[\d,]+ archived$/u, /\d{4}/u);
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: a Documents or Settings dialog that opens without saying what it asks, or drops focus when it closes.
test("Documents and Settings dialogs say their title and text, and give focus back", async () => {
  const { page, open, close, problems } = await launchApp({ documents: 1000 });
  try {
    const button = (name: string | RegExp) => page.getByRole("button", { name }).first();
    await open("/documents?kind=other");
    await expectDialogSpoken(
      page,
      button(/^Hide [\d,]+ small pictures?$/u),
      /^Hide [\d,]+ small pictures?/u,
      /\S/u,
    );
    await open("/settings");
    await expectDialogSpoken(
      page,
      button(new RegExp(`^${copy("accounts.remove")}:`, "u")),
      /pochi\.demo@example\.com/u,
      /\S/u,
    );
    await expectDialogSpoken(
      page,
      button(copy("erase.open")),
      /^Erase everything/u,
      /can’t be undone/u,
    );
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});

// Guards: a screen reader that hears English in a French or Japanese app.
for (const locale of ["fr", "ja"] as const) {
  test(`toasts region, headings, dialogs and close buttons are in ${locale}`, async () => {
    const { page, open, close, problems } = await launchApp({ locale });
    try {
      const say = (key: Parameters<typeof copy>[0]) => t(key, undefined, { locale });
      const named = (role: "region" | "heading" | "button", name: string): Locator =>
        page.getByRole(role, { name, exact: role !== "region" });
      await open("/activity");
      await expect(named("heading", say("activity.title"))).toBeVisible();
      await expect(
        page.getByRole("region", { name: new RegExp(`^${say("settings.notifications")}`, "u") }),
      ).toHaveAttribute("aria-live", "polite");
      await page.getByRole("main").getByRole("listitem").getByRole("button").first().click();
      await expect(page.getByRole("dialog")).toHaveAccessibleName(/\S/u);
      await expect(named("button", say("action.close"))).toBeVisible();
      await open("/settings");
      await named("button", say("erase.open")).click();
      await expect(page.getByRole("dialog")).toMatchAriaSnapshot(`
        - dialog:
          - heading [level=2]
          - paragraph
          - button "${say("erase.cancel")}"
          - button "${say("erase.confirm")}"
      `);
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });
}
