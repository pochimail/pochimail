import type { Page } from "@playwright/test";

const LIVE = '[aria-live]:not([aria-live="off"]), [role="alert"], [role="status"], [role="log"]';

export async function listenForAnnouncements(page: Page): Promise<void> {
  await page.evaluate((live) => {
    const said = new Map<Element, string>();
    const heard: string[] = [];
    const textOf = (region: Element) => (region.textContent ?? "").replace(/\s+/g, " ").trim();
    for (const region of document.querySelectorAll(live)) said.set(region, textOf(region));
    new MutationObserver(() => {
      for (const region of document.querySelectorAll(live)) {
        const text = textOf(region);
        const before = said.get(region);
        said.set(region, text);
        const spokenOnArrival = region.getAttribute("role") === "alert";
        if (text !== "" && text !== before && (before !== undefined || spokenOnArrival))
          heard.push(text);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    Object.assign(window, { heard });
  }, LIVE);
}

export const announcements = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { heard: string[] }).heard);
