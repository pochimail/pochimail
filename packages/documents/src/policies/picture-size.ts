/** A picture's size in pixels, read from its header, never by decoding it. */
export interface PictureSize {
  readonly width: number;
  readonly height: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** JPEG start-of-frame markers, the ones that carry the size: C0 to CF, but not C4 (tables), C8 (reserved) or CC (arithmetic tables). */
const isStartOfFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

function pngSize(view: DataView): PictureSize | null {
  if (view.byteLength < 24 || PNG_SIGNATURE.some((byte, at) => view.getUint8(at) !== byte))
    return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Markers that have no length or end the header before a frame: a stuffed byte, TEM, restarts, SOI, EOI, start of scan. */
const endsHeader = (marker: number) => marker <= 0x01 || (marker >= 0xd0 && marker <= 0xda);

/** Walks the segments as a decoder does: an FF before a marker is fill, so a decoy frame cannot hide the real one. */
function jpegSize(view: DataView): PictureSize | null {
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
  let at = 2;
  while (at + 9 <= view.byteLength) {
    if (view.getUint8(at) !== 0xff) return null;
    const marker = view.getUint8(at + 1);
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (endsHeader(marker)) return null;
    if (isStartOfFrame(marker))
      return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
    const length = view.getUint16(at + 2);
    if (length < 2) return null;
    at += 2 + length;
  }
  return null;
}

/** The size a PNG or JPEG says it has; null for any other format or a header that cannot be read. */
export function pictureSizeOf(bytes: Uint8Array): PictureSize | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return pngSize(view) ?? jpegSize(view);
}
