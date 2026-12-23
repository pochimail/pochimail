import { Icon } from "@pochimail/ui/components/icon";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("icon", () => {
  // Guards: a decorative icon read aloud, or a labelled one hidden from assistive technology.
  it("is hidden unless it has a label", () => {
    const { container } = render(
      <>
        <Icon name="archive" />
        <Icon name="warn" label="Signed out" />
      </>,
    );
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("img", { name: "Signed out" }).hasAttribute("aria-hidden")).toBe(false);
  });
});
