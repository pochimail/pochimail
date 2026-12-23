import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";

const drawingOf = (kind: Parameters<typeof DocGlyph>[0]["kind"]) =>
  render(<DocGlyph kind={kind} />).container.querySelector('[data-slot="doc-glyph"] svg')
    ?.innerHTML;

// Guards: one generic page for every kind, so payslips, IDs and tickets no longer stand out.
it("draws its own glyph for payslips, IDs and tickets", () => {
  const kinds = ["invoice", "payslip", "id", "ticket"] as const;
  expect(new Set(kinds.map(drawingOf)).size).toBe(kinds.length);
});

// Guards: a page that a screen reader announces as an image of nothing.
it("is decorative: the row it sits in carries the words", () => {
  const { container } = render(<DocGlyph kind="ticket" />);
  expect(container.querySelector('[data-slot="doc-glyph"]')?.getAttribute("aria-hidden")).toBe(
    "true",
  );
});
