import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import { PanelState } from "#renderer/lib/panel-state.tsx";
import { readingWords } from "#renderer/lib/reading-copy.ts";
import type { SectionTotals } from "./section-plan.ts";

type Nothing = "loading" | "failed" | "empty";

export const nothingState = (
  waiting: boolean,
  failed: boolean,
  totals: SectionTotals | undefined,
): Nothing => {
  if (waiting) return "loading";
  if (failed) return "failed";
  return totals === undefined ? "loading" : "empty";
};

export function SectionNothing({
  state,
  reading,
  onRetry,
}: {
  state: Nothing;
  reading: Reading | null;
  onRetry: () => void;
}) {
  const t = useT();
  const loading = holdsMoves(reading) ? readingWords(reading, t) : { title: t("section.loading") };
  if (state === "failed") {
    return <PanelState line={t("section.error")} onRetry={onRetry} />;
  }
  if (state === "empty") {
    return <PanelState line={t("state.emptyCategory.title")} />;
  }
  return (
    <>
      <p aria-live="polite" className="m-0 text-body">
        {loading.title}
        {"detail" in loading && loading.detail !== undefined && (
          <span className="block text-caption text-muted-foreground">{loading.detail}</span>
        )}
      </p>
      <div aria-hidden className="flex flex-col gap-2">
        <Skeleton className="h-15" />
        <Skeleton className="h-15" />
        <Skeleton className="h-15" />
      </div>
    </>
  );
}
