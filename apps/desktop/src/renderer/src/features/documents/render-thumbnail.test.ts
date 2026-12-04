// @vitest-environment node
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { demoDocumentPdf } from "#shared/demo-document-pdf.ts";
import { PDF_LIMITS, PDF_OPTIONS } from "./pdf-options.ts";

const pngSize = (dataUrl: string) => {
  const bytes = Buffer.from(dataUrl.replace("data:image/png;base64,", ""), "base64");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};

/** Node has no Path2D: the canvas package the library falls back to there provides it. */
beforeAll(() => {
  const requireFromPdfjs = createRequire(
    createRequire(import.meta.url).resolve("pdfjs-dist/package.json"),
  );
  Reflect.set(globalThis, "Path2D", requireFromPdfjs("@napi-rs/canvas").Path2D);
});

describe("the first page of a saved PDF", () => {
  // Guards: a thumbnail that is not made, is the wrong width, or draws a page other than the first.
  it("is drawn as a PNG of the asked width from the PDF's own bytes", async () => {
    const { renderThumbnail } = await import("./render-thumbnail.ts");
    const url = await renderThumbnail("pdf", demoDocumentPdf(0), 112);
    expect(url.startsWith("data:image/png;base64,")).toBe(true);
    const { width, height } = pngSize(url);
    expect(width).toBe(112);
    expect(height).toBe(Math.ceil(112 * (842 / 595)));
    expect(await renderThumbnail("pdf", demoDocumentPdf(1), 112)).not.toBe(url);
  });

  // Guards: a damaged file hanging the list or showing as a blank page instead of the glyph.
  it("rejects a file that is not a PDF, and the next one still draws", async () => {
    const { renderThumbnail } = await import("./render-thumbnail.ts");
    await expect(
      renderThumbnail("pdf", new TextEncoder().encode("not a pdf"), 112),
    ).rejects.toThrow();
    expect(
      (await renderThumbnail("pdf", demoDocumentPdf(2), 56)).startsWith("data:image/png"),
    ).toBe(true);
  });
});

describe("what a PDF from an email may do (ADR 0022)", () => {
  // Guards: a loosened option letting a PDF reach for the network, a thread, WebAssembly, forms or unbounded work.
  it("opens every document with the pinned options and nothing else", async () => {
    const getDocument = vi.fn(() => ({
      promise: new Promise(() => undefined),
      destroy: async () => undefined,
    }));
    vi.resetModules();
    vi.doMock("pdfjs-dist", () => ({ getDocument, AnnotationMode: { DISABLE: 0 } }));
    vi.doMock("pdfjs-dist/build/pdf.worker.mjs", () => ({ WorkerMessageHandler: {} }));
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
    const { renderThumbnail } = await import("./render-thumbnail.ts");
    await expect(renderThumbnail("pdf", demoDocumentPdf(0), 112)).rejects.toThrow("too long");
    expect(timeout).toHaveBeenCalledWith(PDF_LIMITS.timeoutMs);
    timeout.mockRestore();
    expect(getDocument).toHaveBeenCalledOnce();
    expect(getDocument.mock.calls[0]).toEqual([{ ...PDF_OPTIONS, data: expect.any(Uint8Array) }]);
    vi.doUnmock("pdfjs-dist");
    vi.doUnmock("pdfjs-dist/build/pdf.worker.mjs");
  });

  it("pins the limits and the options that keep a PDF offline and inert", () => {
    expect(PDF_OPTIONS).toMatchObject({
      enableXfa: false,
      useWasm: false,
      disableWorkerRendering: true,
      disableAutoFetch: true,
      disableStream: true,
      disableRange: true,
      stopAtErrors: true,
      verbosity: 0,
    });
    expect(Object.keys(PDF_OPTIONS)).not.toEqual(
      expect.arrayContaining(["url", "cMapUrl", "standardFontDataUrl", "wasmUrl", "iccUrl"]),
    );
    expect(PDF_OPTIONS.maxImageSize).toBeGreaterThan(0);
    expect(PDF_OPTIONS.canvasMaxAreaInBytes).toBeGreaterThan(0);
    expect(PDF_LIMITS.timeoutMs).toBeLessThanOrEqual(10_000);
  });

  // Guards: an upgrade of the library bringing back code that runs strings (the CSP would break it, and it is the way a PDF would run code).
  it("holds no eval and no Function constructor", () => {
    const folder = createRequire(import.meta.url)
      .resolve("pdfjs-dist/package.json")
      .replace("package.json", "build/");
    for (const file of ["pdf.mjs", "pdf.worker.mjs"]) {
      const source = readFileSync(`${folder}${file}`, "utf8");
      expect(source, file).not.toMatch(/\beval\s*\(/);
      expect(source, file).not.toMatch(/new\s+Function\s*\(/);
    }
  });
});
