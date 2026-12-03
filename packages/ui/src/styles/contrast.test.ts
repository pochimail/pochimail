// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Source of truth is read from disk (tokens.css = what ships, tokens.json = the design source); no values are copied here.
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);
const json = JSON.parse(readFileSync(new URL("./tokens.json", import.meta.url), "utf8")) as {
  color: Record<
    string,
    Record<string, { $value?: string; light?: { $value: string }; dark?: { $value: string } }>
  >;
};

type Theme = "light" | "dark";
type Tokens = Record<string, string>;

function cssTokens(selector: ":root" | ".dark"): Tokens {
  const raw: Tokens = {};
  for (const block of css.matchAll(/(^|\n)([^\s{][^{]*)\{([^}]*)\}/g)) {
    if (block[2]?.trim() !== selector) continue;
    for (const decl of (block[3] ?? "").matchAll(
      /--([\w-]+):\s*(#[0-9a-fA-F]{6}|var\(--[\w-]+\))\s*;/g,
    ))
      raw[decl[1] as string] = decl[2] as string;
  }
  const out: Tokens = {};
  for (const [name, value] of Object.entries(raw)) {
    const alias = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
    const resolved = alias ? raw[alias] : value;
    if (resolved?.startsWith("#")) out[name] = resolved;
  }
  return out;
}

const themes: Record<Theme, Tokens> = { light: cssTokens(":root"), dark: cssTokens(".dark") };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground token, background token] by CSS variable name, as used by components (brief §6, docs/design.md › Color).
const surfaces = ["background", "card", "sidebar", "muted", "popover"];
const textPairs: [string, string][] = [
  ...surfaces.flatMap((s): [string, string][] => [
    ["foreground", s],
    ["muted-foreground", s],
    ["foreground-tertiary", s],
  ]),
  ["primary-foreground", "primary"],
  // Composites (M4-04): card text, the always-dark undo toast, the selected pill label.
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["destructive", "background"],
  ["destructive", "card"],
  ["background", "destructive"], // destructive button label
  // Pochi's pick as text, on the surfaces and on its own soft fill.
  ...["background", "card", "muted", "pick-soft"].map((s): [string, string] => ["pick-ink", s]),
  // Text on the ink fills of the sender map and the document monogram (a card-colored letter on ink-1 or ink-2).
  ["foreground", "ink-5"],
  ["muted-foreground", "ink-5"],
  ["card", "ink-1"],
  ["card", "ink-2"],
];
const types = Object.keys(json.color.type ?? {}).map((n) => `type-${n}`);
const graphicPairs: [string, string][] = [
  ["ring", "background"],
  ["ring", "card"],
  ["primary", "background"],
  ["primary", "card"],
  // Unchecked checkbox/radio outline (components use border-foreground-tertiary, see the source check below).
  ["foreground-tertiary", "background"],
  ["foreground-tertiary", "card"],
  // Composites (M4-03): hatched storage segment and ledger bar fill on the muted track, progress fill on its track.
  ["foreground-tertiary", "muted"],
  ["primary", "muted"],
  // Data views (WCAG 1.4.11): ink lines and borders, the pick's stripes and outline, and the focus ring, on every surface and fill they touch. ink-4 and ink-5 are fills that a border or a label always names.
  ...["background", "card", "muted", "sidebar"].flatMap((s): [string, string][] => [
    ["ink-1", s],
    ["ink-2", s],
    ["ink-3", s],
    ["pick", s],
  ]),
  ["ink-2", "ink-5"],
  ["ink-3", "ink-5"],
  ["pick", "ink-5"],
  ["pick", "pick-soft"],
  ["ring", "ink-5"],
  ["ring", "pick-soft"],
  ["ring", "muted"],
  ["ring", "sidebar"],
  ...types.map((c): [string, string] => [c, "muted"]),
  ...types.flatMap((c): [string, string][] => [
    [c, "background"],
    [c, "card"],
  ]),
];

// Pochi's rim light exists in dark only (the charcoal night pose is invisible there; see docs/design.md › Pochi).
const rimPairs = surfaces.map((s): [string, string] => ["mascot-rim", s]);

function failures(tokens: Tokens, pairs: [string, string][], min: number): string[] {
  return pairs.flatMap(([fg, bg]) => {
    const [a, b] = [tokens[fg], tokens[bg]];
    if (!a || !b) return [`${fg} on ${bg}: token missing`];
    const ratio = contrast(a, b);
    return ratio >= min ? [] : [`${fg} on ${bg}: ${ratio.toFixed(2)} < ${min}`];
  });
}

describe.each(["light", "dark"] as const)("%s theme contrast", (theme) => {
  // Guards: a token edited to a value that breaks AA text contrast (4.5:1, tertiary text included).
  it("text pairs are >= 4.5:1", () => {
    expect(failures(themes[theme], textPairs, 4.5)).toEqual([]);
  });

  // Guards: focus ring, primary and category graphics dropping under 3:1.
  it("graphic pairs are >= 3:1", () => {
    expect(failures(themes[theme], graphicPairs, 3)).toEqual([]);
  });
});

// Guards: the charcoal night pose losing its outline on a dark surface.
it("dark theme: Pochi's rim light is >= 3:1 on every surface", () => {
  expect(failures(themes.dark, rimPairs, 3)).toEqual([]);
});

// Guards: tokens.css drifting from tokens.json (the contrast result would then describe the wrong palette).
it("tokens.css matches tokens.json in both themes", () => {
  const map: Record<string, string> = {
    background: "background",
    surface: "card",
    sidebar: "sidebar",
    muted: "muted",
    border: "border",
    text: "foreground",
    textSecondary: "muted-foreground",
    textTertiary: "foreground-tertiary",
    primary: "primary",
    primaryForeground: "primary-foreground",
    focus: "ring",
    danger: "destructive",
    frame: "frame",
    ink2: "ink-2",
    ink3: "ink-3",
    ink4: "ink-4",
    ink5: "ink-5",
    pickSoft: "pick-soft",
    pickInk: "pick-ink",
  };
  const mismatches: string[] = [];
  for (const theme of ["light", "dark"] as const) {
    for (const [name, cssName] of Object.entries(map)) {
      const expected = json.color[theme]?.[name]?.$value;
      if (expected?.toLowerCase() !== themes[theme][cssName]?.toLowerCase())
        mismatches.push(`${theme}.${name} -> --${cssName}`);
    }
    for (const [name, v] of Object.entries(json.color.type ?? {})) {
      if (v[theme]?.$value.toLowerCase() !== themes[theme][`type-${name}`]?.toLowerCase())
        mismatches.push(`${theme}.type.${name}`);
    }
  }
  const rim = json.color.dark?.mascotRim?.$value?.toLowerCase();
  if (rim !== themes.dark["mascot-rim"]?.toLowerCase()) mismatches.push("dark.mascotRim");
  if (themes.light["mascot-rim"] !== undefined) mismatches.push("light.mascotRim must not exist");
  expect(mismatches).toEqual([]);
});

// Guards: the ink steps losing their order (a data view reads darker as more important), or the pick becoming a second ink.
it.each(["light", "dark"] as const)(
  "%s theme: ink steps fade away from the text color",
  (theme) => {
    const tokens = themes[theme];
    const ratios = ["ink-1", "ink-2", "ink-3", "ink-4", "ink-5"].map((n) =>
      contrast(tokens[n] as string, tokens.card as string),
    );
    expect([...ratios].sort((a, b) => b - a)).toEqual(ratios);
    expect(tokens["ink-1"]).toBe(tokens.foreground);
    expect(tokens.pick).toBe(tokens["type-notification"]);
  },
);

// Guards: a vacuous gate. A real token pushed to a failing value must be reported, in either theme.
it("reports a token changed to a failing value", () => {
  const broken = { ...themes.light, "foreground-tertiary": "#B0B4BA", ring: "#E0E0E0" };
  expect(failures(broken, textPairs, 4.5).join()).toContain("foreground-tertiary on background");
  expect(failures(broken, graphicPairs, 3).join()).toContain("ring on card");
  expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
});

// Guards: the control outlines reverting to the hairline --input/--border token (about 1.3:1, fails the 3:1 graphic rule).
it.each(["checkbox", "radio-group", "pill-radio-group"])(
  "%s outline uses the gated token",
  (name) => {
    const src = readFileSync(new URL(`../components/${name}.tsx`, import.meta.url), "utf8");
    expect(src).toContain("border-foreground-tertiary");
    expect(src).not.toMatch(/border-(input|border)\b/);
  },
);

// Guards: a Dialog surface that blends into the dimmed page behind its overlay, or whose edge and nested field outline vanish (#245, #266).
describe.each(["light", "dark"] as const)("%s theme dialog", (theme) => {
  const source = readFileSync(new URL("../components/dialog.tsx", import.meta.url), "utf8");
  const surface = /data-slot="dialog-content"[^"]*"[^"]*\bbg-(\w+)/.exec(source)?.[1];
  const overlay = /data-slot="dialog-overlay"[\s\S]*?\bbg-(\w+)\/(\d+)/.exec(source);
  const field = readFileSync(new URL("../components/text-field.tsx", import.meta.url), "utf8");
  const fieldOutline = /\bborder-(input|border)\b/.exec(field)?.[1];

  const mix = (top: string, bottom: string, alpha: number): string =>
    `#${[1, 3, 5]
      .map((i) => {
        const [t, b] = [top, bottom].map((hex) => Number.parseInt(hex.slice(i, i + 2), 16));
        return Math.round((t as number) * alpha + (b as number) * (1 - alpha))
          .toString(16)
          .padStart(2, "0");
      })
      .join("")}`;

  it("stands out from the dimmed page and keeps its border and nested field visible", () => {
    const tokens = themes[theme];
    const [surfaceColor, pageColor, overlayColor, border, outline] = [
      surface,
      "background",
      overlay?.[1],
      "border",
      fieldOutline,
    ].map((name) => tokens[name ?? ""]);
    if (!surfaceColor || !pageColor || !overlayColor || !border || !outline)
      throw new Error("dialog tokens not found in dialog.tsx or text-field.tsx");
    const dimmed = mix(overlayColor, pageColor, Number(overlay?.[2]) / 100);
    expect(contrast(surfaceColor, dimmed)).toBeGreaterThanOrEqual(1.1);
    expect(contrast(border, surfaceColor)).toBeGreaterThanOrEqual(1.1);
    expect(contrast(outline, surfaceColor)).toBeGreaterThanOrEqual(1.1);
  });
});

// Guards: Windows high contrast erasing a fill or a border, which turns a data view into an empty box. These parts name the system colors that replace theirs.
it.each([
  "bar-chart",
  "sparkline",
  "growth-line",
  "space-bar",
  "sender-map",
  "doc-glyph",
  "scan-progress",
  "scan-status-line",
])("%s keeps its marks in forced colors", (name) => {
  const src = readFileSync(new URL(`../components/${name}.tsx`, import.meta.url), "utf8");
  expect(src).toContain("forced-colors:");
});
