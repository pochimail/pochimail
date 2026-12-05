import { describe, expect, it } from "vitest";
import { thumbnailSize } from "./render-thumbnail.ts";

describe("the size a saved picture is drawn at", () => {
  // Guards: a very tall picture asking for a canvas of any height.
  it("shows the top of a very tall picture at twice its width at most", () => {
    expect(thumbnailSize({ width: 1000, height: 400_000 }, 100)).toEqual({
      width: 100,
      height: 200,
      sourceHeight: 2000,
    });
  });

  // Guards: a page cut short, or a small picture blown up past its own pixels.
  it("keeps a page's proportions and never enlarges a small picture", () => {
    expect(thumbnailSize({ width: 595, height: 842 }, 119)).toMatchObject({
      width: 119,
      height: 168,
    });
    expect(thumbnailSize({ width: 40, height: 50 }, 112)).toEqual({
      width: 40,
      height: 50,
      sourceHeight: 50,
    });
  });
});
