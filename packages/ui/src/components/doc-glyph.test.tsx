import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";

const drawingOf = (kind: Parameters<typeof DocGlyph>[0]["kind"]) =>
  render(<DocGlyph kind={kind} />).container.querySelector('[data-slot="doc-glyph"] svg')
    ?.innerHTML;

// Guards: two kinds sharing a glyph, so the picture no longer tells them apart.
it("draws a different glyph for each kind", () => {
  const kinds = ["invoice", "payslip", "contract", "id", "ticket", "other"] as const;
  expect(new Set(kinds.map(drawingOf)).size).toBe(kinds.length);
});

// Guards: a page that a screen reader announces as an image of nothing.
it("is decorative: the row it sits in carries the words", () => {
  const { container } = render(<DocGlyph kind="ticket" />);
  expect(container.querySelector('[data-slot="doc-glyph"]')?.getAttribute("aria-hidden")).toBe(
    "true",
  );
});
