import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { runnerImport } from "vite";
import { type Entry, hasIconutil, icns, ico } from "./brand/pack.ts";
import { openRaster, type Raster } from "./brand/raster.ts";

type Art = typeof import("./brand/art.tsx");
type Social = typeof import("./brand/social.tsx");
type Output = readonly [path: string, content: string | (() => Promise<Buffer>)];

const UI = fileURLToPath(new URL("..", import.meta.url));
const ROOT = join(UI, "..", "..");
const BRAND = "packages/ui/src/assets/brand";
const BUILD = "apps/desktop/build";
const TRAY = "apps/desktop/resources/tray";
const MONO = { black: "black", white: "white" } as const;

const load = async <T>(file: string): Promise<T> =>
  (
    await runnerImport<T>(join(UI, "scripts", "brand", file), {
      root: UI,
      configFile: false,
      logLevel: "error",
    })
  ).module;

const appIcons = (art: Art) => {
  const std = { lod: "std", light: true } as const;
  const mini = { lod: "mini", scale: 0.92, floorAt: 0.8 } as const;
  return {
    mac: art.stage({
      ...std,
      size: 1024,
      inset: 100,
      radius: 185,
      scale: 0.72,
      floorAt: 0.74,
      drop: true,
    }),
    flat: art.stage({ ...std, size: 1024, inset: 0, radius: 200, scale: 0.74, floorAt: 0.74 }),
    touch: art.stage({ ...std, size: 180, inset: 0, radius: 0, scale: 0.8, floorAt: 0.74 }),
    maskable: art.stage({ ...std, size: 512, inset: 0, radius: 0, scale: 0.6, floorAt: 0.7 }),
    small: art.stage({ ...mini, size: 64, inset: 0, radius: 12 }),
    macSmall: art.stage({ ...mini, size: 64, inset: 4, radius: 13 }),
  };
};

const entries = async (
  raster: Raster,
  svgFor: (size: number) => string,
  sizes: readonly number[],
) => {
  const out: Entry[] = [];
  for (const size of sizes) out.push([size, await raster.png(svgFor(size), size)]);
  return out;
};

const logoFiles = (art: Art): Output[] => [
  [`${BRAND}/mark-light.svg`, art.markColor("light")],
  [`${BRAND}/mark-dark.svg`, art.markColor("dark")],
  ...Object.entries(MONO).map(
    ([name, ink]): Output => [`${BRAND}/mark-mono-${name}.svg`, art.markMono(ink)],
  ),
  [`${BRAND}/wordmark-light.svg`, art.wordmark(art.INK.light)],
  [`${BRAND}/wordmark-dark.svg`, art.wordmark(art.INK.dark)],
  ...Object.entries(MONO).map(
    ([name, ink]): Output => [`${BRAND}/wordmark-mono-${name}.svg`, art.wordmark(ink)],
  ),
  ...(["light", "dark", "mono-black", "mono-white"] as const).map(
    (variant): Output => [`${BRAND}/logo-${variant}.svg`, art.logo(variant)],
  ),
];

const webFiles = (art: Art, raster: Raster, icon: ReturnType<typeof appIcons>): Output[] => [
  [`${BRAND}/web/favicon.svg`, art.favicon()],
  [
    `${BRAND}/web/favicon.ico`,
    async () => ico(await entries(raster, () => icon.small, [16, 32, 48])),
  ],
  [`${BRAND}/web/favicon-16.png`, () => raster.png(icon.small, 16)],
  [`${BRAND}/web/favicon-32.png`, () => raster.png(icon.small, 32)],
  [`${BRAND}/web/apple-touch-icon.png`, () => raster.png(icon.touch, 180)],
  [`${BRAND}/web/icon-192.png`, () => raster.png(icon.flat, 192)],
  [`${BRAND}/web/icon-512.png`, () => raster.png(icon.flat, 512)],
  [`${BRAND}/web/icon-maskable-512.png`, () => raster.png(icon.maskable, 512)],
  [`${BRAND}/web/site.webmanifest`, manifest(art)],
];

const manifest = (art: Art) => {
  const icons = [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ];
  const background = art.BACKGROUND;
  const fields = { name: "Pochimail", short_name: "Pochimail", icons, theme_color: background };
  return `${JSON.stringify({ ...fields, background_color: background, display: "browser" }, null, 2)}\n`;
};

const iconset = async (raster: Raster, icon: ReturnType<typeof appIcons>) => {
  const files = new Map<string, Buffer>();
  for (const size of [16, 32, 128, 256, 512]) {
    files.set(
      `icon_${size}x${size}.png`,
      await raster.png(size <= 32 ? icon.macSmall : icon.mac, size),
    );
    files.set(
      `icon_${size}x${size}@2x.png`,
      await raster.png(size * 2 <= 32 ? icon.small : icon.mac, size * 2),
    );
  }
  return icns(files);
};

const desktopFiles = (raster: Raster, icon: ReturnType<typeof appIcons>): Output[] => {
  const iconFor = (size: number) => (size <= 32 ? icon.small : icon.flat);
  return [
    ...(hasIconutil() ? [[`${BUILD}/icon.icns`, () => iconset(raster, icon)] as const] : []),
    [
      `${BUILD}/icon.ico`,
      async () => ico(await entries(raster, iconFor, [16, 20, 24, 32, 40, 48, 64, 256])),
    ],
    [`${BUILD}/icon.png`, () => raster.png(icon.mac, 512)],
    ...[16, 22, 24, 32, 48, 64, 128, 256, 512].map(
      (size): Output => [
        `${BUILD}/icons/${size}x${size}.png`,
        () => raster.png(iconFor(size), size),
      ],
    ),
  ];
};

const trayFiles = (art: Art, raster: Raster): Output[] => {
  const glyph = { windows: art.BRAND.trayInkWindows.$value, linux: art.BRAND.trayInkLinux.$value };
  const themes = [
    ["light", glyph.windows, glyph.linux],
    ["dark", MONO.white, MONO.white],
  ] as const;
  return [
    [`${TRAY}/trayTemplate.png`, () => raster.png(art.trayGlyph(MONO.black), 22)],
    [`${TRAY}/trayTemplate@2x.png`, () => raster.png(art.trayGlyph(MONO.black), 44)],
    ...themes.flatMap(([theme, windows, linux]): Output[] => [
      [
        `${TRAY}/tray-${theme}-theme.ico`,
        async () =>
          ico(await entries(raster, () => art.trayGlyph(windows), [16, 20, 24, 32, 40, 48])),
      ],
      [`${TRAY}/tray-${theme}-theme.png`, () => raster.png(art.trayGlyph(linux), 22)],
      [`${TRAY}/tray-${theme}-theme@2x.png`, () => raster.png(art.trayGlyph(linux), 44)],
    ]),
  ];
};

const socialFile = (art: Art, social: Social, raster: Raster): Output => [
  `${BRAND}/social/social-preview.png`,
  async () => {
    const dir = mkdtempSync(join(tmpdir(), "pochimail-social-"));
    const file = join(dir, "card.html");
    writeFileSync(file, social.socialHtml(art.logo("light")));
    try {
      return await raster.page(pathToFileURL(file).href, social.SOCIAL.width, social.SOCIAL.height);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
];

const writeAll = async (out: string, outputs: readonly Output[]) => {
  for (const [path, content] of outputs) {
    const file = join(out, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof content === "string" ? content : await content());
  }
};

const buildBrand = async (out: string) => {
  const [art, social] = await Promise.all([load<Art>("art.tsx"), load<Social>("social.tsx")]);
  const raster = await openRaster();
  try {
    const icon = appIcons(art);
    const outputs = [
      ...logoFiles(art),
      ...webFiles(art, raster, icon),
      ...desktopFiles(raster, icon),
      ...trayFiles(art, raster),
      socialFile(art, social, raster),
    ];
    await writeAll(out, outputs);
    process.stdout.write(`${outputs.length} brand files written to ${out}\n`);
    if (!hasIconutil())
      process.stdout.write(
        `iconutil not found (macOS only): ${BUILD}/icon.icns left as committed\n`,
      );
  } finally {
    await raster.close();
  }
};

const { values } = parseArgs({ options: { out: { type: "string" } } });
await buildBrand(values.out ?? ROOT);
