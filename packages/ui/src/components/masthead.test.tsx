import {
  Masthead,
  MastheadAside,
  MastheadDescription,
  MastheadHeader,
  MastheadSay,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

const page = (
  <Masthead universe="cleanup">
    <MastheadTitle>Clean up</MastheadTitle>
    <MastheadSay pochi={<span data-testid="pochi" />}>Three moves are ready.</MastheadSay>
  </Masthead>
);

describe("masthead", () => {
  // Guards: a scene read aloud or reachable by keyboard, or a title that stops being the page heading.
  it("keeps the title a real h1 and hides the scene from assistive tech", () => {
    render(page);
    expect(screen.getByRole("heading", { level: 1, name: "Clean up" })).toBeTruthy();
    const scene = document.querySelector("[data-slot=scene]");
    expect(scene?.closest("[aria-hidden]")).toBeTruthy();
    expect(screen.getByText("Three moves are ready.")).toBeTruthy();
  });

  // Guards: the scene of another world behind the title, or no far props left to drop on medium widths.
  it("draws its own world with far props the width rules can drop", () => {
    render(page);
    const header = document.querySelector("[data-slot=masthead]");
    expect(header?.getAttribute("data-u")).toBe("cleanup");
    expect(header?.querySelector("[data-slot=scene]")?.getAttribute("data-u")).toBe("cleanup");
    expect(header?.querySelectorAll("[data-far]").length).toBeGreaterThan(0);
  });

  // Guards: the front gate drawn at page size, or a page masthead drawn at the front gate's size.
  it("draws the front gate larger than a page", () => {
    render(
      <Masthead universe="setup" size="gate">
        <MastheadTitle>Hi</MastheadTitle>
      </Masthead>,
    );
    const gate = document.querySelector("[data-slot=masthead]");
    expect(gate?.getAttribute("data-size")).toBe("gate");
    expect(gate?.querySelector("[data-slot=scene]")?.parentElement?.className).toContain("w-190");
  });

  // Guards: the subtitle or the side action read as part of the page title, or a 26 px sentence where the 20 px one is asked for.
  it("keeps the subtitle and side action out of the heading and draws the small sentence", () => {
    render(
      <Masthead universe="cleanup">
        <MastheadHeader>
          <MastheadTitle>Archive alerts</MastheadTitle>
          <MastheadDescription>2 senders</MastheadDescription>
          <MastheadAside>
            <button type="button">All moves</button>
          </MastheadAside>
        </MastheadHeader>
        <MastheadSay size="sm" pochi={<span />} lead="One act on many senders.">
          Three moves are ready.
        </MastheadSay>
      </Masthead>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Archive alerts");
    expect(screen.getByRole("button", { name: "All moves" })).toBeTruthy();
    const sentence = document.querySelector("[data-slot=masthead-sentence]");
    expect(sentence?.className).toContain("text-say-sm");
    expect(sentence?.parentElement?.textContent).toContain("One act on many senders.");
  });
});
