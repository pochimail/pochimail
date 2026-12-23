import { asarFilesUnder } from "./asar.ts";

export const e2eSeamLeaksIn = (asar: Uint8Array): string[] =>
  asarFilesUnder(asar, "out")
    .filter(
      ({ path, bytes }) =>
        path.endsWith(".js") &&
        (bytes.includes("POCHIMAIL_E2E_SEAM") || bytes.includes("e2e_test_vault")),
    )
    .map(({ path }) => `${path} (E2E seam)`);
