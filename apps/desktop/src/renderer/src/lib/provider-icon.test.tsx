// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AccountAddress, ProviderIcon } from "./provider-icon.tsx";

afterEach(cleanup);

it("falls back to a generic mail icon for a provider it has no mark for (guards a wrong brand on a new provider)", () => {
  const { container } = render(<ProviderIcon provider="imap" />);
  const icon = container.querySelector("[data-slot=provider-icon]");
  expect(icon?.getAttribute("data-provider")).toBe("generic");
  expect(icon?.getAttribute("aria-hidden")).toBe("true");
});

it.each(["gmail", "graph", "yahoo", "icloud"])(
  "shows the mark of %s beside its account (guards a named provider falling back to the envelope)",
  (provider) => {
    const { container } = render(<ProviderIcon provider={provider} />);
    const icon = container.querySelector("[data-slot=provider-icon]");
    expect(icon?.getAttribute("data-provider")).toBe(provider);
  },
);

it("leads a line about an account with its provider's mark and keeps its words (guards a lost logo or text)", () => {
  const { container } = render(
    <AccountAddress provider="yahoo">Remove ann@example.test?</AccountAddress>,
  );
  expect(container.querySelector("[data-slot=provider-icon][data-provider=yahoo]")).not.toBeNull();
  expect(container.textContent).toContain("Remove ann@example.test?");
});
