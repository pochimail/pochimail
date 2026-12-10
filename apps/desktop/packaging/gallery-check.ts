import { asarFilesUnder } from "./asar.ts";

export const galleryLeaksIn = (asar: Uint8Array): string[] =>
  asarFilesUnder(asar, "out/renderer").flatMap(({ path, bytes }) => [
    ...(path.split("/").at(-1)?.includes("dev-gallery") ? [`${path} (gallery chunk)`] : []),
    ...(path.endsWith(".js") && bytes.includes('"/gallery"') ? [`${path} (route path)`] : []),
  ]);
