import { DocGlyph } from "@pochimail/ui/components/doc-glyph";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";

function glyph(kind: Parameters<typeof DocGlyph>[0]["kind"], issuer?: string) {
  const { container } = render(<DocGlyph kind={kind} issuer={issuer} />);
  const root = container.querySelector('[data-slot="doc-glyph"]');
  return {
    icon: root?.querySelector("svg")?.getAttribute("class") ?? "",
    monogram: container.querySelector('[data-slot="doc-monogram"]'),
  };
}

// Guards: one generic image for every kind, which tells the user nothing about the document.
it("draws a different glyph for each kind", () => {
  const kinds = ["invoice", "payslip", "contract", "id", "ticket", "other"] as const;
  const icons = kinds.map((kind) => glyph(kind, "Harbor Energy").icon);
  expect(new Set(icons).size).toBe(kinds.length);
});

// Guards: a monogram that is not the issuer's, or that changes between renders of the same list.
it.each([
  ["Harbor Energy", "HE"],
  ["northwind telecom ltd", "NT"],
  ["Atlas", "AT"],
  ["山田 商店", "山"],
  ["김민수", "김"],
  ["ヤマダ電機", "ヤ"],
])("draws %s as %s", (issuer, letters) => {
  expect(glyph("invoice", issuer).monogram?.textContent).toBe(letters);
});

it("gives the same issuer the same tone every time", () => {
  const tone = (issuer: string) => glyph("invoice", issuer).monogram?.className;
  expect(tone("Harbor Energy")).toBe(tone("Harbor Energy"));
});

it("is decorative: the row it sits in carries the words", () => {
  const { container } = render(<DocGlyph kind="ticket" issuer="Rail Co" />);
  expect(container.querySelector('[data-slot="doc-glyph"]')?.getAttribute("aria-hidden")).toBe(
    "true",
  );
});

// Guards: a long, blank or missing issuer name overflowing the tile or leaving an empty circle.
it("draws two letters for a long name and no monogram without a name", () => {
  const long =
    "The Northern Regional Electricity and Gas Distribution Company of the Eastern Provinces";
  expect(glyph("invoice", long).monogram?.textContent).toBe("TN");
  expect(glyph("invoice", "").monogram).toBeNull();
  expect(glyph("invoice", "   ").monogram).toBeNull();
  expect(glyph("invoice").monogram).toBeNull();
});
