import { asarFilesUnder } from "./asar.ts";

/** Text from the demo handlers, the fixture adapters and the fixture mailbox, in that order. */
const DEMO_MARKERS = ["pochimail-demo-", "act-demo-", "fixture.example"];

export const demoLeaksIn = (asar: Uint8Array): string[] =>
  asarFilesUnder(asar, "out").flatMap(({ path, bytes }) =>
    path.endsWith(".js")
      ? DEMO_MARKERS.filter((marker) => bytes.includes(marker)).map(
          (marker) => `${path} (${marker})`,
        )
      : [],
  );
