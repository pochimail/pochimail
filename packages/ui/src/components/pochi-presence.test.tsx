import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { PochiPresence, type PochiPresenceProps } from "@pochimail/ui/components/pochi-presence";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.restoreAllMocks());

function stage(props: PochiPresenceProps, animations = true) {
  const { container } = render(
    <MotionProvider animations={animations}>
      <PochiPresence {...props} />
    </MotionProvider>,
  );
  const root = container.querySelector<HTMLElement>('[data-slot="pochi-presence"]');
  const body = container.querySelector('[data-slot="pochi-body"]');
  const loops = body?.getAttribute("class")?.match(/animate-[\w-]+/g) ?? [];
  const shadow = container.querySelector('[data-layer="shadow"]');
  const shown = container.querySelector<SVGElement>('[data-slot="pochi"]')?.dataset.pose;
  return { container, root, body, loops, shadow, shown };
}

describe("PochiPresence states", () => {
  // Guards: a state that shows the wrong pose or loses its motion.
  it.each([
    ["idle", "idle", "animate-presence-breathe"],
    ["thinking", "reading", "animate-presence-sway"],
    ["celebrate", "happy", "animate-presence-hop"],
    ["sleepy", "sleepy", "animate-presence-breathe-slow"],
    ["signedOut", "signedout", "animate-presence-breathe"],
    ["offline", "offline", "animate-presence-breathe-slow"],
    ["docs", "docs", "animate-presence-breathe"],
  ] as const)("%s shows the %s pose and plays %s", (state, pose, animation) => {
    const { loops, shown } = stage({ state });
    expect(shown).toBe(pose);
    expect(loops).toEqual([animation]);
  });

  // Guards: the ground shadow hopping and breathing with the body instead of staying on the ground.
  it("keeps the shadow on the ground while the body hops", () => {
    const { root, body, shadow } = stage({ state: "celebrate" });
    expect(shadow).not.toBeNull();
    expect(body?.contains(shadow ?? null)).toBe(false);
    expect(root?.contains(shadow ?? null)).toBe(true);
    expect(root?.dataset.animated).toBe("true");
  });

  it("rests as idle without a state", () => {
    expect(stage({}).root?.dataset.state).toBe("idle");
  });

  // Guards: the lean going unbounded, toward the wrong side, or doubled by the lean row's own tilt.
  it("leans toward what he talks about, within 11 degrees, with the lean pose", () => {
    const left = stage({ state: "lookToward", lean: -6 });
    expect(left.root?.style.transform).toBe("rotate(-6deg)");
    expect(left.root?.style.getPropertyValue("--pochi-tilt")).toBe("none");
    expect(left.shown).toBe("lean");
    expect(stage({ state: "lookToward", lean: 40 }).root?.style.transform).toBe("rotate(11deg)");
  });

  // Guards: a state change that remounts the drawing instead of cross-fading inside it.
  it("keeps one drawing across state changes", () => {
    const ui = (state: "idle" | "thinking") => (
      <MotionProvider animations>
        <PochiPresence state={state} />
      </MotionProvider>
    );
    const { container, rerender } = render(ui("idle"));
    const svg = container.querySelector('[data-slot="pochi"]');
    rerender(ui("thinking"));
    expect(container.querySelector('[data-slot="pochi"]')).toBe(svg);
    expect(svg?.getAttribute("data-pose")).toBe("reading");
  });

  // Guards: the sleepy tilt, the celebrate hop or a slow eased pose swap playing for people who asked for no motion, or Pochi no longer breathing.
  it.each([
    ["thinking", "animate-presence-breathe"],
    ["celebrate", "animate-presence-breathe"],
    ["sleepy", "animate-presence-breathe-slow"],
  ] as const)(
    "%s is upright with Animations off, only breathes, and only the pose fades",
    (state, breath) => {
      const { root, loops } = stage({ state }, false);
      expect(loops).toEqual([breath]);
      expect(root?.style.transform).toBe("");
      expect(root?.style.getPropertyValue("--pochi-tilt")).toBe("none");
      expect(root?.dataset.animated).toBe("false");
    },
  );

  it("only breathes under prefers-reduced-motion", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) =>
        ({
          matches: query.includes("prefers-reduced-motion"),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    const { root, loops } = stage({ state: "celebrate" });
    expect(loops).toEqual(["animate-presence-breathe"]);
    expect(root?.style.transform).toBe("");
  });
});
