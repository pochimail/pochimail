import { expect, test } from "@playwright/test";
import { type ColorScheme, launchApp } from "./app.ts";
import { COLOR_SCHEMES, skipUnlessBaselineOs } from "./baselines.ts";
import { copy } from "./copy.ts";
import { settledPages } from "./settled-pages.ts";

skipUnlessBaselineOs();

const SIZES = [
  { width: 1280, height: 900 },
  { width: 1024, height: 768 },
  { width: 720, height: 560 },
] as const;

async function shoot(options: {
  readonly name: string;
  readonly documents: number;
  readonly size: { readonly width: number; readonly height: number };
  readonly colorScheme: ColorScheme;
  readonly ready: string;
  readonly path?: string;
}) {
  const { page, open, close, problems } = await launchApp({
    documents: options.documents,
    size: options.size,
    colorScheme: options.colorScheme,
    exactSize: true,
  });
  try {
    await open(options.path ?? "/documents");
    await expect(page.getByText(options.ready)).toBeVisible({ timeout: 30_000 });
    await settledPages(page);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot(`${options.name}.png`, {
      mask: [page.locator('[data-slot="scan-status-line"]')],
    });
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
}

for (const colorScheme of COLOR_SCHEMES) {
  for (const size of SIZES) {
    // Guards: an unintended change to the Documents layout at this window size and colour scheme (cards, strips, preview).
    test(`documents at ${size.width}x${size.height}, ${colorScheme}`, async () => {
      await shoot({
        name: `documents-${size.width}x${size.height}-${colorScheme}`,
        documents: 1000,
        size,
        colorScheme,
        ready: copy("documents.found", { count: 1000 }),
      });
    });
  }
}

// Guards: a library that stops reading well at 15, 10,000 or 100,000+ documents, or an empty one that shows cards with nothing in them.
for (const [documents, ready] of [
  [0, copy("documents.says.empty")],
  [15, copy("documents.found", { count: 15 })],
  [10_000, copy("documents.found", { count: 10_000 })],
  [100_000, copy("documents.found", { count: 100_000 })],
] as const) {
  test(`documents with ${documents} documents`, async () => {
    await shoot({
      name: `documents-${documents}-light`,
      documents,
      size: SIZES[0],
      colorScheme: "light",
      ready,
    });
  });
}

// Guards: an unintended change to Other by type and the offer to hide small pictures.
test("documents, Other by type", async () => {
  await shoot({
    name: "documents-other-light",
    documents: 1000,
    size: SIZES[0],
    colorScheme: "light",
    ready: copy("documents.other.title"),
    path: "/documents?kind=other",
  });
});

for (const [size, moved] of [
  [SIZES[0], "0px 2px"],
  [SIZES[2], "none"],
] as const) {
  // Guards: a kind card that sinks on press where it has no edge to sink onto (the compact ledger row).
  test(`a kind card pressed at ${size.width}x${size.height}`, async () => {
    const { page, open, close, problems } = await launchApp({
      documents: 1000,
      size,
      exactSize: true,
    });
    try {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await open("/documents");
      const card = page.locator('[data-slot="kind-card"]').nth(1);
      await card.locator('[data-slot="kind-card-select"]').hover();
      await page.mouse.down();
      await expect
        .poll(() => card.evaluate((element) => getComputedStyle(element).translate))
        .toBe(moved);
      await page.mouse.up();
      expect(problems).toEqual([]);
    } finally {
      await close();
    }
  });
}
