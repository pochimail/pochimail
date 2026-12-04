import { PDF_LIMITS, PDF_OPTIONS } from "./pdf-options.ts";

type Format = "pdf" | "image";

const loadPdfjs = (() => {
  let loading: Promise<typeof import("pdfjs-dist")> | undefined;
  return () => {
    loading ??= (async () => {
      const [pdfjs, worker] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.mjs"),
      ]);
      // Handing the library its own worker code makes it run on this thread, so no Worker (and no CSP change) is needed.
      Reflect.set(globalThis, "pdfjsWorker", worker);
      return pdfjs;
    })();
    return loading;
  };
})();

/** Rejects when the work takes longer than the limit; the work itself is stopped by its owner. */
function withinTime<T>(work: Promise<T>): Promise<T> {
  const limit = AbortSignal.timeout(PDF_LIMITS.timeoutMs);
  const late = new Promise<never>((_, reject) => {
    const reason = () => reject(new Error("The page took too long to draw"));
    if (limit.aborted) reason();
    else limit.addEventListener("abort", reason, { once: true });
  });
  return Promise.race([work, late]);
}

interface MadeCanvas {
  readonly canvas: HTMLCanvasElement;
  readonly context: CanvasRenderingContext2D;
}

/** The library hands out its canvas factory as an opaque object: the browser's or, in Node, the canvas package's. */
const isCanvasFactory = (
  factory: object,
): factory is { create(width: number, height: number): MadeCanvas } =>
  "create" in factory && typeof factory.create === "function";

async function renderPdf(bytes: Uint8Array, width: number): Promise<string> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ ...PDF_OPTIONS, data: bytes.slice() });
  try {
    return await withinTime(
      (async () => {
        const doc = await task.promise;
        const page = await doc.getPage(1);
        const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
        if (!isCanvasFactory(doc.canvasFactory)) throw new Error("The library has no canvas");
        const { canvas, context } = doc.canvasFactory.create(
          Math.ceil(viewport.width),
          Math.ceil(viewport.height),
        );
        await page.render({
          canvasContext: context,
          canvas,
          viewport,
          annotationMode: pdfjs.AnnotationMode.DISABLE,
          background: "white",
        }).promise;
        return canvas.toDataURL("image/png");
      })(),
    );
  } finally {
    await task.destroy();
  }
}

async function renderImage(bytes: Uint8Array, width: number): Promise<string> {
  const bitmap = await createImageBitmap(new Blob([bytes.slice()]));
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, width / bitmap.width);
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("No canvas to draw the picture on");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * The first page of a saved file as a PNG data URL `width` pixels wide, drawn on this device. One at a time, so
 * a long list never holds the screen; a failure (a damaged file, a page that takes too long) rejects with its cause.
 */
export function renderThumbnail(format: Format, bytes: Uint8Array, width: number): Promise<string> {
  const run = queue.then(() =>
    format === "pdf" ? renderPdf(bytes, width) : renderImage(bytes, width),
  );
  queue = run.catch(() => undefined);
  return run;
}
