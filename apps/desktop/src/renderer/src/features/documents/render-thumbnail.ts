const MAX_HEIGHT_RATIO = 2;

export function thumbnailSize(source: { width: number; height: number }, width: number) {
  const scale = Math.min(1, width / source.width);
  const drawnWidth = Math.max(1, Math.round(source.width * scale));
  const drawnHeight = Math.max(
    1,
    Math.min(Math.round(source.height * scale), drawnWidth * MAX_HEIGHT_RATIO),
  );
  return { width: drawnWidth, height: drawnHeight, sourceHeight: drawnHeight / scale };
}

async function renderImage(bytes: Uint8Array, width: number): Promise<string> {
  const bitmap = await createImageBitmap(new Blob([bytes.slice()]));
  try {
    const size = thumbnailSize(bitmap, width);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("No canvas to draw the picture on");
    context.drawImage(bitmap, 0, 0, bitmap.width, size.sourceHeight, 0, 0, size.width, size.height);
    return canvas.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}

let queue: Promise<unknown> = Promise.resolve();

export function renderThumbnail(bytes: Uint8Array, width: number): Promise<string> {
  const run = queue.then(() => renderImage(bytes, width));
  queue = run.catch(() => undefined);
  return run;
}
