import { expect, test } from "@playwright/test";
import { launchApp } from "./app.ts";

type Mark = {
  entry: string;
  /** The mark that carries the meaning: the stripes of a pick, the line of a trend, the border of a tile. */
  selector: string;
  property: "fill" | "stroke" | "borderTopColor";
  /** The system color that replaces its own in forced colors. */
  system: "CanvasText" | "Highlight";
};

const marks: Mark[] = [
  {
    entry: "data:SenderMap",
    selector: "pattern rect >> nth=-1",
    property: "fill",
    system: "CanvasText",
  },
  {
    entry: "data:BarChart",
    selector: "pattern rect >> nth=-1",
    property: "fill",
    system: "CanvasText",
  },
  ...(["archive", "unsubscribe", "trash"] as const).map(
    (act): Mark => ({
      entry: "data:SpaceBar",
      selector: `pattern[id$="-${act}"] rect >> nth=-1`,
      property: "fill",
      system: "CanvasText",
    }),
  ),
  {
    entry: "data:SpaceBar",
    selector: 'rect[data-pattern="stays"]',
    property: "fill",
    system: "CanvasText",
  },
  ...(["call", "kept"] as const).map(
    (act): Mark => ({
      entry: "data:SpaceBar",
      selector: `rect[data-pattern="${act}"]`,
      property: "stroke",
      system: "CanvasText",
    }),
  ),
  {
    entry: "data:Sparkline",
    selector: "svg path >> nth=-1",
    property: "stroke",
    system: "CanvasText",
  },
  {
    entry: "data:GrowthLine",
    selector: "svg path >> nth=-1",
    property: "stroke",
    system: "CanvasText",
  },
  {
    entry: "data:DocGlyph",
    selector: '[data-slot="doc-glyph"]',
    property: "borderTopColor",
    system: "CanvasText",
  },
  {
    entry: "data:ScanStatusLine",
    selector: "kbd",
    property: "borderTopColor",
    system: "CanvasText",
  },
  {
    entry: "motion:ScanProgressUnknown",
    selector: '[data-slot="scan-progress-wait"]',
    property: "borderTopColor",
    system: "Highlight",
  },
];

// Guards: Windows high contrast erasing a stripe, line or border that carries the meaning of a data view, which leaves a pick looking like any other box.
test("the data views keep their marks in forced colors", async () => {
  const { page, open, close, problems } = await launchApp();
  try {
    await open("/gallery");
    const paintsSystemColor = (mark: Mark) =>
      page
        .locator(`[data-gallery-entry="${mark.entry}"]`)
        .locator(mark.selector)
        .evaluate((element, { property, system }) => {
          const probe = document.body.appendChild(document.createElement("span"));
          probe.style.color = system;
          const expected = getComputedStyle(probe).color;
          probe.remove();
          return getComputedStyle(element)[property] === expected;
        }, mark);

    await page.emulateMedia({ forcedColors: "none" });
    for (const mark of marks)
      expect(await paintsSystemColor(mark), `${mark.entry} ${mark.selector}`).toBe(false);
    await page.emulateMedia({ forcedColors: "active" });
    for (const mark of marks)
      await expect.poll(() => paintsSystemColor(mark), `${mark.entry} ${mark.selector}`).toBe(true);
    expect(problems).toEqual([]);
  } finally {
    await close();
  }
});
