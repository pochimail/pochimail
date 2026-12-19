import { NextUp, NextUpNow, NextUpStep } from "@pochimail/ui/components/next-up";
import { StampTag } from "@pochimail/ui/components/stamp-tag";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

const step = (title: string, state?: "done" | "now") => (
  <NextUpStep key={title} object="tray" state={state} title={title} description="Soon." />
);

describe("next up", () => {
  // Guards: steps passed in a fragment lost, or the current step not announced as current.
  it("lists every step it is given and marks the current one", () => {
    const firstTwo = (
      <>
        {step("Connect", "done")}
        {step("Read", "now")}
      </>
    );
    render(
      <NextUp title="What comes next">
        {firstTwo}
        {step("Sort")}
      </NextUp>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "What comes next" })).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(
      ["Connect", "Read", "Sort"].map((t) => `${t}Soon.`),
    );
    expect(items.filter((li) => li.getAttribute("aria-current") === "step")).toEqual([items[1]]);
  });

  // Guards: the "now" mark or the pick tag losing the words the page gave it.
  it("keeps the page's words on the now mark and the stamp tag", () => {
    render(
      <>
        <NextUpNow>now</NextUpNow>
        <StampTag>Pochi’s pick</StampTag>
      </>,
    );
    expect(screen.getByText("now")).toBeTruthy();
    expect(screen.getByText("Pochi’s pick").getAttribute("data-slot")).toBe("stamp-tag");
  });
});
