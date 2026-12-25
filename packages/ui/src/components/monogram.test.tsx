import { Monogram } from "@pochimail/ui/components/monogram";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";

// Guards: a tile that is not the issuer's, or that overflows on a long name.
it.each([
  ["Harbor Energy", "HE"],
  ["northwind telecom ltd", "NT"],
  ["Atlas", "AT"],
  ["山田 商店", "山"],
  ["김민수", "김"],
  ["ヤマダ電機", "ヤ"],
  ["The Northern Regional Electricity and Gas Distribution Company", "TN"],
])("draws %s as %s", (issuer, letters) => {
  const { container } = render(<Monogram issuer={issuer} />);
  expect(container.querySelector('[data-slot="monogram"]')?.textContent).toBe(letters);
});

// Guards: an empty tile drawn for a sender without a name.
it("draws no monogram without a name", () => {
  const { container } = render(<Monogram issuer="  " />);
  expect(container.querySelector('[data-slot="monogram"]')).toBeNull();
});
