import { expect, type Page } from "@playwright/test";
import axe, { type AxeResults } from "axe-core";

const RULE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const CONTROLS =
  'button, a[href], input, select, textarea, summary, label:has(input), [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role^="menuitem"]';

const ROVING = '[role="radiogroup"], [role="tablist"], [role="menu"], [role="listbox"]';

const OPEN_TOOLTIP = '[data-slot="tooltip-content"]:not([data-state="closed"])';

async function settle(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const running = document
      .getAnimations()
      .filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
      .filter((a) => a.playState === "running");
    for (const animation of running) animation.finish();
    return running.length === 0;
  });
}

async function violations(page: Page, within: string | undefined): Promise<string[]> {
  if (!(await page.evaluate(() => "axe" in window))) await page.evaluate(axe.source);
  return page.evaluate(
    async ({ within, tags }) => {
      const run = (window as unknown as { axe: typeof axe }).axe.run;
      const result: AxeResults = await run(within === undefined ? document : within, {
        runOnly: { type: "tag", values: tags },
      });
      return result.violations.flatMap((violation) =>
        violation.nodes.map(
          (node) => `${violation.id}: ${node.target.join(" ")} ${node.failureSummary ?? ""}`,
        ),
      );
    },
    { within, tags: RULE_TAGS },
  );
}

const pointerAndReach = (page: Page, within: string | undefined): Promise<string[]> =>
  page.evaluate(
    ({ within, controls, roving }) => {
      const root = within === undefined ? document : document.querySelector(within);
      return [...(root?.querySelectorAll<HTMLElement>(controls) ?? [])].flatMap((element) => {
        const off =
          element.matches(':disabled, [aria-disabled="true"], [data-disabled]') ||
          element.closest('[inert], [aria-hidden="true"]') !== null ||
          !element.checkVisibility({ visibilityProperty: true });
        if (off) return [];
        const name = `${element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").slice(0, 40)}"`;
        const found: string[] = [];
        const textField = element.matches("textarea, input:not([type=checkbox], [type=radio])");
        if (!textField && getComputedStyle(element).cursor !== "pointer")
          found.push(`cursor: ${name}`);
        const skipped =
          element.tabIndex < 0 &&
          element.closest(roving) === null &&
          !element.matches("label, input[type=radio]");
        if (skipped) found.push(`not reachable with Tab: ${name}`);
        return found;
      });
    },
    { within, controls: CONTROLS, roving: ROVING },
  );

export async function expectAccessible(page: Page, where: string, within?: string): Promise<void> {
  await settle(page);
  const found = [...(await violations(page, within)), ...(await pointerAndReach(page, within))];
  expect.soft(found, where).toEqual([]);
}

const focusedElement = (page: Page, step: number) =>
  page.evaluate((step) => {
    const element = document.activeElement as HTMLElement | null;
    if (element === null || element === document.body) return null;
    if (element.dataset.tabbed !== undefined) return "again" as const;
    element.dataset.tabbed = String(step);
    const look = () => {
      for (const animation of element.getAnimations({ subtree: true })) animation.finish();
      const boxes: Element[] = [element];
      for (let up = element.parentElement; up !== null && boxes.length < 5; up = up.parentElement)
        boxes.push(up);
      return boxes
        .flatMap((box) => [getComputedStyle(box), getComputedStyle(box, "::after")])
        .map((s) => [s.outlineStyle, s.outlineWidth, s.boxShadow, s.borderColor, s.backgroundColor])
        .join("|");
    };
    const focused = look();
    element.blur();
    const blurred = look();
    element.focus({ focusVisible: true } as FocusOptions);
    const name = `${element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").slice(0, 40)}"`;
    return { name, visible: focused !== blurred };
  }, step);

const forgetTabbed = (page: Page) =>
  page.evaluate(() => {
    for (const element of document.querySelectorAll<HTMLElement>("[data-tabbed]"))
      delete element.dataset.tabbed;
  });

const outOfOrder = (page: Page) =>
  page.evaluate(() => {
    const childToward = (parent: Element, node: Element): Element =>
      node.parentElement === parent || node.parentElement === null
        ? node
        : childToward(parent, node.parentElement);
    const comesFirst = (a: Element, b: Element): boolean => {
      let shared = a.parentElement;
      while (shared !== null && !shared.contains(b)) shared = shared.parentElement;
      if (
        shared !== null &&
        getComputedStyle(shared).getPropertyValue("reading-flow") === "grid-rows"
      ) {
        const [first, second] = [childToward(shared, a), childToward(shared, b)];
        if (first !== second) {
          const [from, to] = [first.getBoundingClientRect(), second.getBoundingClientRect()];
          return from.top < to.top || (from.top === to.top && from.left < to.left);
        }
      }
      return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    };
    const byTab = [...document.querySelectorAll<HTMLElement>("[data-tabbed]")].sort(
      (a, b) => Number(a.dataset.tabbed) - Number(b.dataset.tabbed),
    );
    const name = (element: HTMLElement) =>
      `${element.tagName.toLowerCase()} "${(element.getAttribute("aria-label") ?? element.textContent ?? "").slice(0, 40)}"`;
    const found: string[] = [];
    let wraps = 0;
    byTab.forEach((next, index) => {
      const previous = byTab[index - 1];
      if (previous === undefined) return;
      if (comesFirst(next, previous)) {
        wraps += 1;
        return;
      }
      const from = previous.getBoundingClientRect();
      const to = next.getBoundingClientRect();
      const sameColumn = to.left < from.right && from.left < to.right;
      const sameRow = to.top < from.bottom && from.top < to.bottom;
      if ((sameColumn && to.bottom <= from.top) || (sameRow && to.right <= from.left))
        found.push(`${name(previous)} then ${name(next)}`);
    });
    if (wraps > 1) found.push(`Tab goes back in the document ${wraps} times`);
    return found;
  });

export async function expectKeyboardFocus(page: Page, where: string): Promise<void> {
  const hidden: string[] = [];
  let reached = 0;
  await forgetTabbed(page);
  for (let press = 0; press < 80; press += 1) {
    await page.keyboard.press("Tab");
    const focused = await focusedElement(page, press);
    if (focused === "again") break;
    if (focused === null) continue;
    reached += 1;
    if (!focused.visible) hidden.push(focused.name);
    if ((await page.locator(OPEN_TOOLTIP).count()) > 0)
      await expectAccessible(page, `${where}, tooltip of ${focused.name}`, OPEN_TOOLTIP);
  }
  expect.soft(reached, `${where}: Tab reaches a control`).toBeGreaterThan(0);
  expect.soft(hidden, `${where}: focus is visible`).toEqual([]);
  expect.soft(await outOfOrder(page), `${where}: Tab follows the reading order`).toEqual([]);
}
