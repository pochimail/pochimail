import type { PochiState } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { failureSentence } from "./failure-words.ts";
import type { Reading } from "./moves.ts";

export interface PochiWords {
  readonly pose: Exclude<PochiState, "lookToward">;
  readonly title: string;
  readonly detail?: string | undefined;
}

export function readingWords(reading: Reading, t: T): PochiWords {
  switch (reading.state) {
    case "stopped":
      if (reading.reason === "rate-limited")
        return {
          pose: "sleepy",
          title: t("scan.line.queued"),
          detail: t("cleanup.stopped.detail"),
        };
      return {
        pose: reading.reason === "offline" ? "offline" : "idle",
        title: t("cleanup.stopped.title"),
        detail: `${failureSentence(reading.reason, t)} ${t("cleanup.stopped.detail")}`,
      };
    case "paused":
      return {
        pose: "sleepy",
        title: t("cleanup.paused.title", { count: reading.read }),
      };
    case "reading":
      return {
        pose: "thinking",
        title: t("cleanup.reading.title", { count: reading.read }),
      };
  }
}
