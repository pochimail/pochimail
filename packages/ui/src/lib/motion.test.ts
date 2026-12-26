// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { MOTION, MOTION_EASE } from "@pochimail/ui/lib/motion";
import { describe, expect, it } from "vitest";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const clips = read("../../../../docs/design/screens/assets/s-motion.js");
const kit = read("../../../../docs/design/screens/assets/kit.css");
const css = read("../styles/globals.css");
const design = read("../../../../docs/design.md");

describe("motion catalog timings", () => {
  // Guards: a constant drifting from the screens reference without anyone noticing.
  it("every catalog timing appears in the screens reference", () => {
    const table = Object.fromEntries(
      [...(/const M = \{([^}]+)\}/.exec(clips)?.[1] ?? "").matchAll(/(\w+): (\d+)/g)].map((m) => [
        m[1],
        Number(m[2]),
      ]),
    );
    expect(table).toEqual({
      press: MOTION.pressMs,
      panel: MOTION.panelMs,
      screen: MOTION.screenMs,
      sheet: MOTION.sheetMs,
      progress: MOTION.progressMs,
      toast: MOTION.toastMs,
      undo: MOTION.undoMs,
      hop: MOTION.presenceHopMs,
      look: MOTION.presenceLookMs,
      back: MOTION.presenceLookReturnMs,
      pose: MOTION.presencePoseFadeMs,
    });
    const seconds = (name: string) =>
      Number(new RegExp(`animation: ${name} ([\\d.]+)s`).exec(kit)?.[1]) * 1000;
    expect(seconds("p-breathe")).toBe(MOTION.presenceBreathMs);
    expect(seconds("p-breathe-slow")).toBe(MOTION.presenceSleepyBreathMs);
    expect(seconds("p-sway")).toBe(MOTION.presenceSwayMs);
    expect(seconds("p-blink")).toBe(MOTION.mascotBlinkMs);
    expect(seconds("glide")).toBe(MOTION.scanGlideMs);
    expect(MOTION_EASE.replaceAll(" ", "")).toBe("cubic-bezier(0.22,1,0.36,1)");
    expect(kit).toContain(`animation: p-found ${MOTION.mascotFoundMs}ms`);
    expect(kit).toContain(
      `.p-flap-c { transform-origin: 120px 63px; transition: transform ${MOTION.flapMs}ms`,
    );
    expect(kit).toContain(
      `.p-letter { transform: translateY(62px); transition: transform ${MOTION.letterMs}ms`,
    );
    expect(kit).toContain(`transition: left ${MOTION.switchMs}ms`);
  });

  // Guards: a timing drifting from the design rules.
  it("the timings appear in design.md", () => {
    expect(design).toContain(`flap ${MOTION.flapMs}ms, letter ${MOTION.letterMs}ms`);
  });

  // Guards: CSS keyframe durations drifting from the constants the tests above pin to the board.
  it("CSS animations use the catalog durations and one easing", () => {
    const anim = (name: string) =>
      new RegExp(
        `--animate-${name}: [\\w-]+ (\\d+)ms ${MOTION_EASE.replace(/[()]/g, "\\$&")}`,
      ).exec(css)?.[1];
    expect(Number(anim("screen-in"))).toBe(MOTION.screenMs);
    expect(Number(anim("sheet-in"))).toBe(MOTION.sheetMs);
    expect(Number(anim("sheet-scrim-in"))).toBe(MOTION.sheetMs);
    expect(Number(anim("pochi-found"))).toBe(MOTION.mascotFoundMs);
    expect(
      Number(/--animate-pochi-breathe: [\w-]+ ([\d.]+)s /.exec(css)?.[1]) * 1000,
      "pochi-breathe",
    ).toBe(MOTION.mascotBreathingMs);
    for (const name of ["pochi-glance", "pochi-nod", "pochi-tilt"])
      expect(Number(anim(name)), `${name} duration`).toBe(MOTION.mascotIdleMs);
    for (const [name, ms] of [
      ["presence-breathe", MOTION.presenceBreathMs],
      ["presence-breathe-slow", MOTION.presenceSleepyBreathMs],
      ["presence-sway", MOTION.presenceSwayMs],
    ] as const)
      expect(
        Number(new RegExp(`--animate-${name}: [\\w-]+ ([\\d.]+)s `).exec(css)?.[1]) * 1000,
        name,
      ).toBe(ms);
    expect(
      Number(/--animate-scan-glide: [\w-]+ ([\d.]+)s /.exec(css)?.[1]) * 1000,
      "scan-glide",
    ).toBe(MOTION.scanGlideMs);
    for (const name of ["presence-hop", "presence-shadow-hop"])
      expect(Number(new RegExp(`--animate-${name}: [\\w-]+ (\\d+)ms `).exec(css)?.[1]), name).toBe(
        MOTION.presenceHopMs,
      );
    expect(css).toContain(`animation: pochi-lid ${MOTION.mascotBlinkMs / 1000}s infinite`);
    // Guards: a Pochi pose layer moving on its own timing instead of the catalog's.
    expect(css).toContain(`transition: opacity ${MOTION.presencePoseFadeMs}ms ease-out`);
    expect(css).toContain(
      `[data-layer="all"] {\n  transition: transform ${MOTION.presenceLookMs}ms`,
    );
    expect(css).toMatch(
      new RegExp(`"flap-open"\\]\\) \\{\\n  transition: transform ${MOTION.flapMs}ms`),
    );
    expect(css).toContain(`[data-layer="letter"] {\n  transition: transform ${MOTION.letterMs}ms`);
    expect(css).toContain(
      `[data-state="celebrate"][data-animated="true"] [data-slot="pochi"] [data-layer="shadow"] {\n  animation: var(--animate-presence-shadow-hop);`,
    );
    expect(css).toMatch(
      new RegExp(
        `\\[data-animated="false"\\] \\[data-slot="pochi"\\] \\[data-layer\\] \\{\\n  transition: opacity ${MOTION.reducedFadeMs}ms linear;\\n  animation: none;`,
      ),
    );
    expect(css).toMatch(new RegExp(`\\[data-sonner-toast\\][^}]*${MOTION.toastMs}ms`));
  });

  // Guards: a decorative loop sneaking in; only Pochi's breathing, blink, thinking sway and sleepy breathing and the scan hairline's glide may repeat, never an idle flourish or a hop.
  it("only the mascot animations loop", () => {
    const loops = [...css.matchAll(/--animate-([\w-]+):[^;]*\binfinite\b/g)].map((m) => m[1]);
    expect(loops.sort()).toEqual([
      "pochi-blink",
      "pochi-breathe",
      "presence-breathe",
      "presence-breathe-slow",
      "presence-sway",
      "scan-glide",
    ]);
  });

  // Guards: component classes hard-coding a timing or easing instead of the catalog tokens/inline MOTION values.
  it("components carry no stray duration or easing literals", () => {
    const dir = new URL("../components/", import.meta.url);
    const files = readdirSync(dir).filter(
      (f) => f.endsWith(".tsx") && !/\.(test|stories)\./.test(f),
    );
    files.push(
      "../../../../apps/desktop/src/renderer/src/features/onboarding/onboarding-layout.tsx",
    );
    const bad = files.flatMap((f) => {
      const src = readFileSync(new URL(f, dir), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      return [
        ...src.matchAll(/duration-\d|duration-\[|ease-\[|cubic-bezier|[^-(]ease-out|\b\d+ms\b/g),
      ].map((m) => `${f}: ${m[0]}`);
    });
    expect(bad).toEqual([]);
  });

  // Guards: design tokens used by classes (duration-(--duration-press)) drifting from the catalog.
  it("tokens.css press and panel durations match the catalog", () => {
    const tokens = read("../styles/tokens.css");
    expect(tokens).toContain(`--duration-press: ${MOTION.pressMs}ms`);
    expect(tokens).toContain(`--duration-panel: ${MOTION.panelMs}ms`);
    expect(tokens).toContain(`--ease-out: ${MOTION_EASE}`);
  });

  const media = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}\n/.exec(css)?.[1] ?? "";
  const attr = css.slice(css.indexOf(':root[data-animations="off"] {'));
  const norm = (x: string) =>
    x.replace(/:root\[data-animations="off"\]\s*/g, "").replace(/\s+/g, " ");

  // Guards: reduced motion or Animations off still moving things: slide distances must be 0, only opacity/colors transition, over the 200 ms cross-fade.
  it.each([
    ["prefers-reduced-motion", media],
    ["Animations off", attr],
  ])("%s removes transforms and leaves an opacity cross-fade", (_n, block) => {
    expect(block).toContain("--motion-screen-from: 0px");
    expect(block).toContain("--motion-sheet-from: 0px");
    expect(block).toContain("[data-sonner-toast]");
    expect(block).toMatch(/transition-property: opacity,/);
    expect(block).not.toMatch(/transition-property:[^;]*transform/);
    expect(block).toContain(`animation-duration: ${MOTION.reducedFadeMs}ms`);
    expect(block).toContain(`transition-duration: ${MOTION.reducedFadeMs}ms`);
  });

  // Guards: reduced motion stopping Pochi's breathing or the unknown-total hairline, or letting the blink or the thinking sway loop.
  it.each([
    ["prefers-reduced-motion", media],
    ["Animations off", attr],
  ])("%s keeps only the breathing, and the hairline looping", (_n, block) => {
    const kept =
      /:not\(([^)]*)\)[^{]*\{\s*animation-duration: (\d+)ms !important;\s*animation-iteration-count: 1 !important;/.exec(
        block,
      );
    expect(Number(kept?.[2])).toBe(MOTION.reducedFadeMs);
    expect(kept?.[1]?.split(", ").sort()).toEqual([
      ".animate-pochi-breathe",
      ".animate-presence-breathe",
      ".animate-presence-breathe-slow",
      ".animate-scan-glide",
    ]);
  });

  // Guards: the two reduced-motion blocks (OS preference, Animations setting) diverging.
  it("both reduced-motion blocks declare the same neutralising rules", () => {
    const decls = (x: string) => [...norm(x).matchAll(/[\w-]+: [^;]+;/g)].map((m) => m[0]).sort();
    expect([...new Set(decls(media))]).toEqual([...new Set(decls(attr))]);
  });

  // Guards: a new keyframe moving with a literal distance that reduced motion cannot neutralise (Pochi's are gated in JS).
  it("every non-mascot keyframe transform reads a --motion-shift variable", () => {
    const frames = [...css.matchAll(/@keyframes ([\w-]+) \{([^\n]*\}|[\s\S]*?\n {0,2}\})/g)];
    const moving = frames.filter(
      ([, name, body]) =>
        !/^(pochi|presence|scan)/.test(name ?? "") && /translate/.test(body ?? ""),
    );
    expect(moving.length).toBeGreaterThan(0);
    for (const [, name, body] of moving)
      for (const m of (body ?? "").matchAll(/translate[XY]\(([^)]*\)?)\)/g))
        expect(m[1], `${name} translate`).toContain("var(--motion-");
  });
});
