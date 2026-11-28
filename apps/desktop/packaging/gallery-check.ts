import { asarFilesUnder } from "./asar.ts";

/** M4-18: the dev gallery is compiled out of production. Its renderer chunk is named after its page and holds the `/gallery` route path. */

/**
 * Returns what in the packaged app's `out/renderer` shows the gallery shipped: a gallery chunk file name or the route path in
 * any bundled script. Only `out/renderer` is inspected: the archive also carries `src/`, which legitimately contains the (inert) gallery sources.
 */
export const galleryLeaksIn = (asar: Uint8Array): string[] =>
  asarFilesUnder(asar, "out/renderer").flatMap(({ path, bytes }) => [
    ...(path.split("/").at(-1)?.includes("dev-gallery") ? [`${path} (gallery chunk)`] : []),
    ...(path.endsWith(".js") && bytes.includes('"/gallery"') ? [`${path} (route path)`] : []),
  ]);
