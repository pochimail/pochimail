import { expect, test } from "@playwright/test";
import { type ColorScheme, launchApp } from "./app.ts";
import { COLOR_SCHEMES, skipUnlessBaselineOs } from "./baselines.ts";
import { copy } from "./copy.ts";
import { settledDocuments } from "./settled-pages.ts";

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
    await expect(page.getByText(options.ready).first()).toBeVisible({ timeout: 30_000 });
    await settledDocuments(page);
    // The masked block is shorter while a check runs, so wait for it to come to rest.
    await page
      .locator(
        '[data-slot="scan-status-line"]:is([data-status="idle"], [data-status="done"]) button',
      )
      .waitFor();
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
    // Guards: an unintended change to the Documents layout at this window size and colour scheme (tabs, months, rows).
    test(`documents at ${size.width}x${size.height}, ${colorScheme}`, async () => {
      await shoot({
        name: `documents-${size.width}x${size.height}-${colorScheme}`,
        documents: 1000,
        size,
        colorScheme,
        ready: copy("documents.more"),
      });
    });
  }
}

// Guards: a library that stops reading well at 15, 10,000 or 100,000+ documents, or an empty one that shows tabs with nothing in them.
for (const [documents, ready] of [
  [0, copy("documents.says.empty")],
  [15, copy("documents.kind.invoice")],
  [10_000, copy("documents.more")],
  [100_000, copy("documents.more")],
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

// Guards: an unintended change to Other and the offer to hide small pictures.
test("documents, Other", async () => {
  await shoot({
    name: "documents-other-light",
    documents: 1000,
    size: SIZES[0],
    colorScheme: "light",
    ready: copy("documents.more"),
    path: "/documents?kind=other",
  });
});
