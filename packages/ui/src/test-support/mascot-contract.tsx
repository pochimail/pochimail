import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { POSES, type PochiPose } from "@pochimail/ui/illustrations/pochi";
import type * as React from "react";
import { expect, it } from "vitest";
import {
  MASCOT_BLINK_DURATION_MS,
  MASCOT_BREATHING_DURATION_MS,
  MASCOT_FOUND_DURATION_MS,
  Mascot,
  MascotProvider,
} from "../components/mascot";

export type MascotRender = (element: React.ReactElement) => string;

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
    expect(html).not.toMatch(/animate-pochi-(blink|found)/);
    expect(html).toContain("animate-pochi-breathe");
  });

  it("guards a mascot that moves, or stops breathing, when prefers-reduced-motion is active", () => {
    const restore = stubReducedMotion(true);
    try {
      const html = render(
        <MascotProvider>
          <Mascot pose="idle" />
        </MascotProvider>,
      );
      expect(html).not.toMatch(/animate-pochi-(blink|found)/);
      expect(html).toContain("animate-pochi-breathe");
    } finally {
      restore();
    }
  });

  it("guards layout shift when Show Pochi is off by rendering no mascot but keeping layout intact", () => {
    const html = render(
      <MascotProvider showPochi={false}>
        <Mascot pose="happy" />
      </MascotProvider>,
    );
    expect(html).not.toContain('data-slot="mascot"');
    expect(html).not.toContain("<svg");
    expect(html).toContain('data-slot="mascot-placeholder"');
    expect(html).toContain("invisible");
  });

  it("guards wrong motion timings by exposing Motion.dc.html values as constants", () => {
    expect(MASCOT_BREATHING_DURATION_MS).toBe(4200);
    expect(MASCOT_BLINK_DURATION_MS).toBe(5300);
    expect(MASCOT_FOUND_DURATION_MS).toBe(620);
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
