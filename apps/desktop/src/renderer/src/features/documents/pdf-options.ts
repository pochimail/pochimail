/** What a PDF from an email may take while its first page is drawn: bounded, offline, and nothing it carries runs. */
export const PDF_LIMITS = {
  /** Pixels of one image inside the page. */
  imagePixels: 16_000_000,
  /** Bytes of the canvas the page is drawn on. */
  canvasBytes: 16_000_000,
  timeoutMs: 8_000,
} as const;

/**
 * The options every `getDocument` call gets. No worker thread and no WebAssembly (the CSP allows neither), no
 * network (no map, font or wasm URL is given, and streaming and range requests are off), no XFA forms, and the
 * first error stops the parse. Scripting and annotations are never created: only the page's own drawing runs.
 */
export const PDF_OPTIONS = {
  enableXfa: false,
  useWasm: false,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
  disableWorkerRendering: true,
  disableAutoFetch: true,
  disableStream: true,
  disableRange: true,
  stopAtErrors: true,
  maxImageSize: PDF_LIMITS.imagePixels,
  canvasMaxAreaInBytes: PDF_LIMITS.canvasBytes,
  verbosity: 0,
} as const;
