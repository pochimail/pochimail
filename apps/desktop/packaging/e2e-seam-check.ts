import { asarFilesUnder } from "./asar.ts";

export const e2eSeamLeaksIn = (asar: Uint8Array): string[] =>
  asarFilesUnder(asar, "out")
    .filter(
      ({ path, bytes }) =>
        path.endsWith(".js") &&
        ["POCHIMAIL_E2E_SEAM", "e2e_test_vault", "POCHIMAIL_BACKGROUND"].some((marker) =>
          bytes.includes(marker),
        ),
    )
    .map(({ path }) => `${path} (E2E seam)`);
