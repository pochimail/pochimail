// @vitest-environment jsdom
// Guards: a side list entry that does nothing, leaving the section off screen and focus behind.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { SettingsColumns, SettingsNav, SettingsNavItem } from "./settings-nav.tsx";

afterEach(cleanup);

it("brings the chosen section to the top and moves focus to its title", async () => {
  const scrolled = vi.fn();
  Element.prototype.scrollIntoView = scrolled;
  render(
    <SettingsColumns>
      <SettingsNav aria-label="Sections">
        <SettingsNavItem target="settings-appearance">Appearance</SettingsNavItem>
      </SettingsNav>
      <SettingsSection id="settings-appearance" title="Appearance">
        <li>Theme</li>
      </SettingsSection>
    </SettingsColumns>,
  );

  await userEvent.click(screen.getByRole("button", { name: "Appearance" }));

  expect(scrolled).toHaveBeenCalledWith({ block: "start" });
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Appearance" }));
});
