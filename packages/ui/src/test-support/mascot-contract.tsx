import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { POSES, type PochiPose } from "@pochimail/ui/illustrations/pochi";
import type * as React from "react";
import { expect, it } from "vitest";
import { Mascot } from "../components/mascot";

type MascotRender = (element: React.ReactElement) => string;

const POSE_NAMES = Object.keys(POSES).filter((name): name is PochiPose => name in POSES);

function stubReducedMotion(matches: boolean): () => void {
  if (typeof window === "undefined") return () => {};
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

export function mascotBehaviorContract(render: MascotRender): void {
  it("guards a mascot that moves, or stops breathing, when Animations preference is off", () => {
    const html = render(
      <MotionProvider animations={false}>
        <Mascot pose="idle" />
      </MotionProvider>,
    );
    expect(html).not.toMatch(/animate-pochi-found/);
    expect(html).toContain("animate-pochi-breathe");
  });

  it("guards a mascot that moves, or stops breathing, when prefers-reduced-motion is active", () => {
    const restore = stubReducedMotion(true);
    try {
      const html = render(<Mascot pose="idle" />);
      expect(html).not.toMatch(/animate-pochi-found/);
      expect(html).toContain("animate-pochi-breathe");
    } finally {
      restore();
    }
  });

  it("guards decorative mascot announcing itself by staying hidden from assistive tech", () => {
    const html = render(<Mascot pose="idle" />);
    expect(html).toMatch(/data-slot="mascot"[^>]*aria-hidden="true"/);
  });

  it.each(POSE_NAMES)("guards a missing %s pose by drawing it as the SVG build", (pose) => {
    const html = render(<Mascot pose={pose} />);
    expect(html).toContain(`data-pose="${pose}"`);
    expect(html).toMatch(new RegExp(`<svg[^>]*data-pose="${pose}"`));
  });
}
