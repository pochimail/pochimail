import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PseudoLocalePreview } from "./pseudo-locale-preview.tsx";

describe("pseudo-locale story (P13)", () => {
  it("keeps long accented copy inside wrapping elements (guards overflow when copy expands)", () => {
    const { container } = render(
      <div className="w-80">
        <PseudoLocalePreview />
      </div>,
    );
    expect(container.textContent).toMatch(/[äëïöüÿ]/u);
    expect(container.textContent?.length).toBeGreaterThan(120);
    expect(container.querySelector('[data-slot="status-strip"] .break-words')).not.toBeNull();
    expect(container.querySelector('[data-slot="recommendation-row"] .min-w-0')).not.toBeNull();
    expect(container.querySelector('[data-slot="recommendation-row"] .break-words')).not.toBeNull();
  });
});
