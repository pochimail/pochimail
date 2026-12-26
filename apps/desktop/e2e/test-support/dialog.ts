import { expect, type Locator, type Page } from "@playwright/test";

export async function expectDialogSpoken(
  page: Page,
  opener: Locator,
  title: RegExp,
  text: RegExp,
): Promise<void> {
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName(title);
  await expect(dialog).toHaveAccessibleDescription(text);
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
}
