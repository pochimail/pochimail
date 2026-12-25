import { KindIcon } from "@pochimail/ui/components/kind-icon";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";

const drawingOf = (kind: Parameters<typeof KindIcon>[0]["kind"]) =>
  render(<KindIcon kind={kind} />)
    .container.querySelector("svg")
    ?.innerHTML.replace(/ (id|filter)="[^"]*"/g, "");

// Guards: two tabs sharing a drawing, so the picture no longer tells them apart.
it("draws a different picture for each kind", () => {
  const kinds = ["invoice", "payslip", "contract", "id", "ticket", "other"] as const;
  expect(new Set(kinds.map(drawingOf)).size).toBe(kinds.length);
});
