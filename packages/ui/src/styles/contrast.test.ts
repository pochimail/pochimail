// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Theme = "light" | "dark";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);
type Value = { $value: string };
type PerTheme = { light?: Value; dark?: Value };
const json = JSON.parse(readFileSync(new URL("./tokens.json", import.meta.url), "utf8")) as {
  color: Record<Theme, Record<string, Value>> & {
    type: Record<string, PerTheme>;
    universe: Record<string, Record<string, PerTheme> | string>;
  };
  shadow: Record<Theme, Record<string, Value>>;
};

type Tokens = Record<string, string>;

function cssDeclarations(selector: string): Tokens {
  const raw: Tokens = {};
  for (const block of css.matchAll(/(^|\n)([^\s{][^{]*)\{([^}]*)\}/g)) {
    if (block[2]?.trim() !== selector) continue;
    for (const decl of (block[3] ?? "").matchAll(/--([\w-]+):\s*([^;]+);/g))
      raw[decl[1] as string] = (decl[2] as string).trim();
  }
  return raw;
}

function cssTokens(...selectors: string[]): Tokens {
  const raw: Tokens = Object.assign({}, ...selectors.map(cssDeclarations));
  const out: Tokens = {};
  for (const [name, value] of Object.entries(raw)) {
    let resolved: string | undefined = value;
    for (let alias = aliasOf(resolved); alias; alias = aliasOf(resolved)) resolved = raw[alias];
    if (resolved && /^#[0-9a-fA-F]{6}$/.test(resolved)) out[name] = resolved;
  }
  return out;
}

function aliasOf(value: string | undefined): string | undefined {
  return value ? /^var\(--([\w-]+)\)$/.exec(value)?.[1] : undefined;
}

const themes: Record<Theme, Tokens> = { light: cssTokens(":root"), dark: cssTokens(".dark") };
const universes = Object.keys(json.color.universe).filter((u) => !u.startsWith("$"));
const universeTokens = (theme: Theme, u: string): Tokens =>
  theme === "light"
    ? cssTokens(":root", `[data-u="${u}"]`)
    : cssTokens(".dark", `[data-u="${u}"]`, `.dark [data-u="${u}"]`);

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

const surfaces = ["background", "card", "sidebar", "muted", "popover"];
const textPairs: [string, string][] = [
  ...surfaces.flatMap((s): [string, string][] => [
    ["foreground", s],
    ["muted-foreground", s],
    ["foreground-tertiary", s],
  ]),
  ["primary-foreground", "primary"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["destructive", "background"],
  ["destructive", "card"],
  ["background", "destructive"],
  ...["background", "card", "muted", "pick-soft"].map((s): [string, string] => ["pick-ink", s]),
  ["foreground", "pick-soft"],
  ["foreground", "ink-5"],
  ["muted-foreground", "ink-5"],
  ["card", "ink-1"],
  ["card", "ink-2"],
  ["muted-foreground", "accent"],
  ["tooltip-foreground", "tooltip"],
];
const types = Object.keys(json.color.type ?? {}).map((n) => `type-${n}`);
const graphicPairs: [string, string][] = [
  ["ring", "background"],
  ["ring", "card"],
  ["primary", "background"],
  ["primary", "card"],
  ["foreground-tertiary", "background"],
  ["foreground-tertiary", "card"],
  ["foreground-tertiary", "muted"],
  ["primary", "muted"],
  ...["background", "card", "muted", "sidebar"].flatMap((s): [string, string][] => [
    ["ink-1", s],
    ["ink-2", s],
    ["ink-3", s],
    ["pick", s],
  ]),
  ["ink-2", "ink-5"],
  ["ink-3", "ink-5"],
  ["ink-3", "accent"],
  ["pick", "ink-5"],
  ["pick", "pick-soft"],
  ["primary", "pick-soft"],
  ["ring", "ink-5"],
  ["ring", "pick-soft"],
  ["ring", "muted"],
  ["ring", "sidebar"],
  ["stamp", "card"],
  ...types.map((c): [string, string] => [c, "muted"]),
  ...types.flatMap((c): [string, string][] => [
    [c, "background"],
    [c, "card"],
  ]),
];

const rimPairs = surfaces.map((s): [string, string] => ["mascot-rim", s]);
const wallPairs = (u: string): [string, string][] =>
  u === "night"
    ? [
        ["u-ink", "u-wall"],
        ["u-ink-2", "u-wall"],
      ]
    : [
        ["foreground", "u-wall"],
        ["muted-foreground", "u-wall"],
      ];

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

  // Guards: a page title on a scene wall dropping under AA (the night grade carries its own ink).
  it.each(universes)("%s wall keeps its text >= 4.5:1", (u) => {
    expect(failures(universeTokens(theme, u), wallPairs(u), 4.5)).toEqual([]);
  });
});

// Guards: the charcoal night pose losing its outline on a dark surface.
it("dark theme: Pochi's rim light is >= 3:1 on every surface", () => {
  expect(failures(themes.dark, rimPairs, 3)).toEqual([]);
  expect(failures(themes.dark, [["felt-rim", "card"]], 3)).toEqual([]);
});

// Guards: tokens.css drifting from tokens.json (the contrast result would then describe the wrong palette).
it("tokens.css matches tokens.json in both themes", () => {
  const renamed: Record<string, string> = {
    surface: "card",
    text: "foreground",
    textSecondary: "muted-foreground",
    textTertiary: "foreground-tertiary",
    focus: "ring",
    danger: "destructive",
  };
  const kebab = (name: string) => name.replace(/[A-Z0-9]/g, (c) => `-${c.toLowerCase()}`);
  const selector = { light: ":root", dark: ".dark" };
  type Pin = [selector: string, name: string, value: string | undefined];
  const expected: Pin[] = (["light", "dark"] as const).flatMap((theme) => [
    ...Object.entries(json.color[theme]).map(
      ([name, v]): Pin => [selector[theme], renamed[name] ?? kebab(name), v.$value],
    ),
    ...Object.entries(json.color.type).map(
      ([name, v]): Pin => [selector[theme], `type-${name}`, v[theme]?.$value],
    ),
    ...Object.entries(json.shadow[theme]).map(
      ([name, v]): Pin => [selector[theme], `${name}-shadow`, v.$value],
    ),
    ...universes.flatMap((u) =>
      Object.entries(json.color.universe[u] as Record<string, PerTheme>)
        .filter(([, v]) => v[theme])
        .map(
          ([step, v]): Pin => [
            `${theme === "dark" ? ".dark " : ""}[data-u="${u}"]`,
            `u-${kebab(step)}`,
            v[theme]?.$value,
          ],
        ),
    ),
  ]);
  const mismatches = expected
    .filter(
      ([sel, name, value]) => value?.toLowerCase() !== cssDeclarations(sel)[name]?.toLowerCase(),
    )
    .map(([sel, name]) => `${sel} --${name}`);
  if (cssDeclarations(":root")["mascot-rim"] !== undefined)
    mismatches.push("light.mascotRim must not exist");
  expect(mismatches).toEqual([]);
});

// Guards: the ink steps losing their order (a data view reads darker as more important), or the pick becoming a second ink.
it.each(["light", "dark"] as const)(
  "%s theme: ink steps fade away from the text color",
  (theme) => {
    const tokens = themes[theme];
    const ratios = ["ink-1", "ink-2", "ink-3", "ink-5"].map((n) =>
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
