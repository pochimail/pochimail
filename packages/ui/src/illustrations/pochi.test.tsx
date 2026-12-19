import {
  FELT_HEX,
  POSES,
  Pochi,
  type PochiPose,
  PochiStill,
} from "@pochimail/ui/illustrations/pochi";
import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

const POSE_NAMES = Object.keys(POSES).filter((name): name is PochiPose => name in POSES);

describe("Pochi poses", () => {
  // Guards: a pose row that fails to draw, live or as a still in either theme.
  it.each(POSE_NAMES)("draws %s live and as a still in both themes", (pose) => {
    for (const html of [
      renderToStaticMarkup(<Pochi pose={pose} />),
      renderToStaticMarkup(<PochiStill pose={pose} theme="light" />),
      renderToStaticMarkup(<PochiStill pose={pose} theme="dark" />),
    ]) {
      expect(html).toMatch(new RegExp(`^<svg[^>]*data-pose="${pose}"`));
      expect(html).toContain('data-layer="edge"');
    }
  });

  // Guards: a pose swap that unmounts the drawing, so one frame shows no Pochi.
  it("keeps every layer mounted when the pose changes", () => {
    const { container, rerender } = render(<Pochi pose="idle" />);
    const svg = container.querySelector("svg");
    const layers = container.querySelectorAll("[data-layer]").length;
    for (const pose of POSE_NAMES) {
      rerender(<Pochi pose={pose} />);
      expect(container.querySelector("svg")).toBe(svg);
      expect(container.querySelectorAll("[data-layer]")).toHaveLength(layers);
      expect(svg?.querySelector('[data-layer="edge"]')?.getAttribute("style") ?? "").not.toMatch(
        /opacity: 0/,
      );
    }
  });

  // Guards: two Pochis on one screen sharing clip and filter ids, so one draws with the other's shapes.
  it("gives every instance its own ids", () => {
    const html = renderToStaticMarkup(
      <>
        <Pochi pose="idle" />
        <PochiStill pose="idle" theme="light" />
      </>,
    );
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // Guards: a still that reads a token, which a favicon or an image file cannot resolve.
  it("bakes stills from the felt table only", () => {
    const html = renderToStaticMarkup(<PochiStill pose="docs" theme="dark" />);
    expect(html).not.toContain("var(");
    expect(html).toContain(FELT_HEX.dark.rim);
  });
});
