import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { holdsMoves, type Reading } from "#renderer/lib/moves.ts";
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
  const navigate = useNavigate();
  const toOverview = () => void navigate({ to: "/overview" });
  const loading = holdsMoves(reading) ? readingWords(reading, t) : { title: t("section.loading") };
  if (state === "failed")
    return (
      <EmptyState role="alert" object="pigeonholes">
        <EmptyStateTitle>{t("section.error")}</EmptyStateTitle>
        <EmptyStateActions>
          <Button onClick={onRetry}>{t("overview.retry")}</Button>
        </EmptyStateActions>
      </EmptyState>
    );
  if (state === "empty") {
    return <EmptyCategoryState onAction={toOverview} />;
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
