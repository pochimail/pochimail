import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { PochiPresence, type PochiPresenceProps } from "@pochimail/ui/components/pochi-presence";
import { MOTION } from "@pochimail/ui/lib/motion";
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
  const body = container.querySelector<HTMLElement>('[data-slot="pochi-presence-body"]');
  const shown = [...container.querySelectorAll<HTMLElement>('[data-slot="mascot"]')]
    .filter((mascot) => mascot.style.opacity === "1")
    .map((mascot) => mascot.dataset.pose);
  return { container, root, body, shown };
}

describe("PochiPresence states", () => {
  // Guards: a state that shows the wrong pose or loses its motion.
  it.each([
    ["idle", "default", "animate-presence-breathe"],
    ["thinking", "reading", "animate-presence-sway"],
    ["celebrate", "happy", "animate-presence-hop"],
    ["sleepy", "happy", "animate-presence-breathe-slow"],
  ] as const)("%s shows the %s pose and plays %s", (state, pose, animation) => {
    const { body, shown } = stage({ state });
    expect(shown).toEqual([pose]);
    expect(body?.className).toContain(animation);
  });

  it("rests as idle without a state", () => {
    expect(stage({}).root?.dataset.state).toBe("idle");
  });

  // Guards: the lean going unbounded or toward the wrong side, and the cross-fade replaced by a swap.
  it("leans toward what he talks about, within 11 degrees, and fades poses", () => {
    expect(stage({ state: "lookToward", lean: -6 }).root?.style.transform).toBe("rotate(-6deg)");
    expect(stage({ state: "lookToward", lean: 40 }).root?.style.transform).toBe("rotate(11deg)");
    const { container } = stage({ state: "thinking" });
    const layers = [...container.querySelectorAll<HTMLElement>('[data-slot="mascot"]')];
    expect(layers).toHaveLength(3);
    expect(layers.every((layer) => layer.style.transition.startsWith("opacity "))).toBe(true);
  });

  // Guards: the sleepy tilt, the celebrate hop or a slow eased pose swap playing for people who asked for no motion, or Pochi no longer breathing.
  it.each([
    ["thinking", "animate-presence-breathe"],
    ["celebrate", "animate-presence-breathe"],
    ["sleepy", "animate-presence-breathe-slow"],
  ] as const)(
    "%s is upright with Animations off, only breathes, and only the pose fades",
    (state, breath) => {
      const { container, root, body } = stage({ state }, false);
      expect(body?.className.match(/animate-[\w-]+/g)).toEqual([breath]);
      for (const layer of container.querySelectorAll<HTMLElement>('[data-slot="mascot"]'))
        expect(layer.style.transition).toBe(`opacity ${MOTION.reducedFadeMs}ms linear 0ms`);
      expect(root?.style.transform).toBe("");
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
    const { root, body } = stage({ state: "celebrate" });
    expect(body?.className.match(/animate-[\w-]+/g)).toEqual(["animate-presence-breathe"]);
    expect(root?.style.transform).toBe("");
  });
});
