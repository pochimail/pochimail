import type { PochiState } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { Reading } from "./moves.ts";

export interface PochiWords {
  readonly pose: Exclude<PochiState, "lookToward">;
  readonly title: string;
  readonly detail?: string;
}

const stoppedWords = (reason: Extract<Reading, { state: "stopped" }>["reason"], t: T) =>
  reason === "offline" ? t("scan.line.offline") : t(`scan.line.reason.${reason}`);

export function readingWords(reading: Reading, t: T): PochiWords {
  switch (reading.state) {
    case "stopped":
      return {
        pose: reading.reason === "offline" ? "offline" : "idle",
        title: t("cleanup.stopped.title"),
        detail: `${stoppedWords(reading.reason, t)} ${t("cleanup.stopped.detail")}`,
      };
    case "paused":
      return {
        pose: "sleepy",
        title: t("cleanup.paused.title", { count: reading.read }),
        detail: t("cleanup.paused.detail"),
      };
    case "reading":
      return {
        pose: "thinking",
        title: t("cleanup.reading.title", { count: reading.read }),
        detail: t("cleanup.reading.detail"),
      };
  }
}
