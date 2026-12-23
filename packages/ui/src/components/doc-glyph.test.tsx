import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";

const iconOf = (kind: Parameters<typeof DocGlyph>[0]["kind"]) =>
  render(<DocGlyph kind={kind} />)
    .container.querySelector('[data-slot="doc-glyph"] svg')
    ?.getAttribute("class") ?? "";

// Guards: one generic image for every kind, which tells the user nothing about the document.
it("draws a different glyph for each kind", () => {
  const kinds = ["invoice", "payslip", "contract", "id", "ticket", "other"] as const;
  expect(new Set(kinds.map(iconOf)).size).toBe(kinds.length);
});

// Guards: a page that a screen reader announces as an image of nothing.
it("is decorative: the row it sits in carries the words", () => {
  const { container } = render(<DocGlyph kind="ticket" />);
  expect(container.querySelector('[data-slot="doc-glyph"]')?.getAttribute("aria-hidden")).toBe(
    "true",
  );
});
