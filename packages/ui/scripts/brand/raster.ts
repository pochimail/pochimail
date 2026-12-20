import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { _electron, type Page } from "playwright-core";

const executablePath = createRequire(import.meta.url)("electron");
const linuxArgs = process.platform === "linux" ? ["--no-sandbox"] : [];

export type Raster = {
  png: (svg: string, size: number) => Promise<Buffer>;
  page: (url: string, width: number, height: number) => Promise<Buffer>;
  close: () => Promise<void>;
};

const sized = (svg: string, size: number) =>
  svg.replace("<svg ", `<svg width="${size}" height="${size}" `);

const pngOf = (page: Page) => async (svg: string, size: number) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent">${sized(svg, size)}</body>`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
};

const pageOf = (page: Page) => async (url: string, width: number, height: number) => {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await page.evaluate(() =>
    Promise.all([
      ...[...document.fonts].map((face) => face.load()),
      ...[...document.images].map((image) => image.decode()),
    ]),
  );
  return page.screenshot({ clip: { x: 0, y: 0, width, height } });
};

export const openRaster = async (): Promise<Raster> => {
  if (typeof executablePath !== "string")
    throw new Error("electron is not installed: run pnpm install");
  const app = await _electron
    .launch({
      executablePath,
      args: [fileURLToPath(new URL("./window.cjs", import.meta.url)), ...linuxArgs],
    })
    .catch((cause: unknown) => {
      throw new Error(
        "Electron could not start; on Linux run the script under a display (xvfb-run)",
        { cause },
      );
    });
  const page = await app.firstWindow();
  return { png: pngOf(page), page: pageOf(page), close: () => app.close() };
};
