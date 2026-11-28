import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";
import { copy } from "./copy.ts";
import { startSorting, walkToSetup } from "./onboarding.ts";

// Guards: a section page that is empty while its sidebar count is not (#133), or an action that cannot be confirmed or undone (#134, #136).
test("a section lists its emails; archive and Trash act on the picks and Undo brings them back", async () => {
  const running = await launchApp({ firstRun: true });
  const { page } = running;
  try {
    await running.open("/welcome");
    await walkToSetup(page);
    await startSorting(page);
    await page.getByRole("button", { name: copy("action.close") }).click();
    await page.getByRole("link", { name: copy("type.notification") }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: copy("type.notification") }),
    ).toBeVisible();
    await expect(page.getByText(copy("state.emptyCategory.title"))).toBeHidden();

    const pickable = page.locator('[role="checkbox"]:not([disabled])');
    await pickable.first().click();
    await page.getByRole("button", { name: copy("review.action.archive") }).click();
    await expect(page.getByText(copy("review.done.archive", { count: 1 }))).toBeVisible();
    await page
      .getByRole("button", { name: copy("action.undo") })
      .first()
      .click();

    await pickable.first().click();
    await page.getByRole("button", { name: copy("review.action.trash") }).click();
    await expect(page.getByText(copy("review.confirm.trash.title", { count: 1 }))).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: copy("review.action.trash") })
      .click();
    await expect(page.getByText(copy("review.done.trash", { count: 1 }))).toBeVisible();

    await page.getByRole("link", { name: copy("activity.title") }).click();
    await expect(page.getByText(copy("activity.undone"), { exact: true }).first()).toBeVisible();
    await expect(page.getByText(copy("activity.trash.title", { count: 1 })).first()).toBeVisible();
    expect(running.problems).toEqual([]);
  } finally {
    await running.close();
  }
});
