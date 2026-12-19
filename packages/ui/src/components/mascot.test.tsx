import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { MOTION } from "@pochimail/ui/lib/motion";
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mascotBehaviorContract } from "../test-support/mascot-contract";
import { Mascot, MascotProvider } from "./mascot";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderMarkup(element: React.ReactElement): string {
  const { container } = render(element);
  return container.innerHTML;
}

describe("Mascot behavior contract", () => {
  mascotBehaviorContract(renderMarkup);
});

describe("Mascot public behavior", () => {
  // Guards: a small Pochi that animates or loses its edge, instead of the baked still per theme.
  it("draws a baked still per theme from the felt table at mini size", () => {
    const html = renderMarkup(<Mascot pose="reading" size="mini" />);
    const stills = html.match(/<svg[^>]*data-slot="pochi-still"[^>]*>/g) ?? [];
    expect(stills).toHaveLength(2);
    expect(stills[0]).toMatch(/dark:hidden/);
    expect(stills[1]).toMatch(/hidden dark:block/);
    expect(html).not.toContain("var(--felt");
    expect(html).not.toContain('data-slot="pochi"');
  });

  // Guards: Pochi vanishing on dark surfaces, or a light Pochi without its thin edge.
  it("traces body and hands with the felt rim token, which carries the dark rim", () => {
    const html = renderMarkup(<Mascot pose="idle" />);
    expect(html).toMatch(/data-layer="edge"[^>]*stroke="var\(--felt-rim\)"/);
    expect(html.match(/stroke="var\(--felt-rim\)"/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("guards the idle breathing loop when animations are enabled", () => {
    const html = renderMarkup(
      <MotionProvider animations>
        <Mascot pose="idle" />
      </MotionProvider>,
    );
    expect(html).toContain("animate-pochi-breathe");
    expect(html).not.toContain("animate-pochi-found");
  });

  // Guards: lids blinking over eyes a pose holds half closed (sleepy, offline).
  it("blinks open eyes and holds the lid of sleepy and offline", () => {
    for (const pose of ["idle", "reading", "lean"] as const) {
      const html = renderMarkup(<Mascot pose={pose} />);
      expect(html.match(/data-layer="lid"/g), pose).toHaveLength(2);
    }
    for (const pose of ["sleepy", "offline"] as const) {
      const html = renderMarkup(<Mascot pose={pose} />);
      expect(html, pose).not.toContain('data-layer="lid"');
      expect(html.match(/data-layer="lid-held"/g), pose).toHaveLength(2);
    }
  });

  it("guards missing found reaction by playing the squish-bounce when Pochi finds something", () => {
    const html = renderMarkup(<Mascot reaction="found" />);
    expect(html).toContain("animate-pochi-found");
    expect(html).toContain('data-reaction="found"');
  });

  it("guards found reaction animating when Animations are off", () => {
    const html = renderMarkup(
      <MotionProvider animations={false}>
        <Mascot reaction="found" />
      </MotionProvider>,
    );
    expect(html).not.toContain("animate-pochi-found");
    expect(html).not.toContain("animate-pochi-blink");
  });

  it("guards a mascot that moves, or stops breathing, under the real prefers-reduced-motion media query", () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      const html = renderMarkup(<Mascot pose="idle" />);
      expect(html).not.toMatch(/animate-pochi-(blink|found)/);
      expect(html).toContain("animate-pochi-breathe");
      expect(html).toContain('data-animated="false"');
      expect(html).not.toMatch(/data-idle=|animate-pochi-(glance|nod|tilt)/);
    } finally {
      window.matchMedia = original;
    }
  });
});

describe("Mascot idle flourishes", () => {
  it("guards the one-shot cadence: a flourish waits for the gap, then clears", () => {
    // Guards: an idle flourish firing immediately, looping, or leaving its class on Pochi.
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
    const { container } = render(
      <MotionProvider animations>
        <Mascot />
      </MotionProvider>,
    );
    act(() => {
      vi.advanceTimersByTime(MOTION.mascotIdleMinGapMs - 1);
    });
    expect(container.innerHTML).not.toContain("data-idle=");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(container.innerHTML).toContain('data-idle="glance"');
    expect(container.innerHTML).toContain("animate-pochi-glance");
    act(() => {
      vi.advanceTimersByTime(MOTION.mascotIdleMs);
    });
    expect(container.innerHTML).not.toContain("data-idle=");
    expect(container.innerHTML).not.toContain("animate-pochi-glance");
  });

  it.each([
    [0.5, "nod"],
    [0.99, "tilt"],
  ])("guards the %s pose selecting its own class", (poseRandom, pose) => {
    // Guards: the random picker applying the wrong keyframe class or data attribute.
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(poseRandom);
    const { container } = render(
      <MotionProvider animations>
        <Mascot />
      </MotionProvider>,
    );
    act(() => {
      vi.advanceTimersByTime(MOTION.mascotIdleMinGapMs);
    });
    expect(container.innerHTML).toContain(`data-idle="${pose}"`);
    expect(container.innerHTML).toContain(`animate-pochi-${pose}`);
  });

  it("guards no idle timers when Animations are off or Pochi is hidden", () => {
    // Guards: a hidden or motionless Pochi still animating in the background.
    vi.useFakeTimers();
    const off = render(
      <MotionProvider animations={false}>
        <Mascot />
      </MotionProvider>,
    );
    const hiddenLocal = render(
      <MotionProvider animations>
        <Mascot show={false} />
      </MotionProvider>,
    );
    const hiddenSetting = render(
      <MotionProvider animations>
        <MascotProvider showPochi={false}>
          <Mascot />
        </MascotProvider>
      </MotionProvider>,
    );
    act(() => {
      vi.advanceTimersByTime(MOTION.mascotIdleMaxGapMs * 10);
    });
    for (const html of [off, hiddenLocal, hiddenSetting].map((r) => r.container.innerHTML)) {
      expect(html).not.toContain("data-idle=");
      expect(html).not.toMatch(/animate-pochi-(glance|nod|tilt)/);
    }
  });
});
