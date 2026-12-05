import { crc32, deflateSync } from "node:zlib";

const WIDTH = 120;
const HEIGHT = 170;

type Box = readonly [level: number, x: number, y: number, w: number, h: number];

/** Grey boxes on white, in five layouts: an identity page with its photo and lines, no text. */
const LAYOUTS: readonly (readonly Box[])[] = [0, 1, 2, 3, 4].map((layout) => [
  [180, 10 + (layout % 2) * 60, 14, 44, 56],
  ...Array.from(
    { length: 4 + layout },
    (_, i): Box => [150, 10, 84 + i * 7, i % 3 === 2 ? 60 : 100, 4],
  ),
  [40, 10, 150, 40 + layout * 8, 8],
]);

const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, check]);
};

/** A small greyscale PNG of a scanned page, for the demo's ID documents: a picture the screen can draw. */
export function demoScanPng(layout: number): Uint8Array {
  const pixels = Buffer.alloc((WIDTH + 1) * HEIGHT, 255);
  for (let y = 0; y < HEIGHT; y += 1) pixels[y * (WIDTH + 1)] = 0;
  for (const [level, x, top, w, h] of LAYOUTS[layout % LAYOUTS.length] ?? [])
    for (let y = top; y < top + h; y += 1)
      pixels.fill(level, y * (WIDTH + 1) + 1 + x, y * (WIDTH + 1) + 1 + x + w);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header.writeUInt8(8, 8);
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(pixels)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}
