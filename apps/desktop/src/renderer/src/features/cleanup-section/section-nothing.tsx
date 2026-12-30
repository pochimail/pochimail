import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Icon } from "@pochimail/ui/components/icon";
import { MastheadAside, MastheadTitle } from "@pochimail/ui/components/masthead";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link, useNavigate } from "@tanstack/react-router";
import { CleanupMasthead } from "#renderer/lib/cleanup-masthead.tsx";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { holdsMoves, type Reading } from "#renderer/lib/moves.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { PageBody } from "#renderer/lib/page-body.tsx";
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

export function AllMoves({ t }: { readonly t: T }) {
  return (
    <Button asChild variant="secondary" size="sm">
      <Link to="/cleanup" search={carryAccount}>
        <Icon name="back" />
        {t("section.allMoves")}
      </Link>
    </Button>
  );
}

export function SectionNothing({
  title,
  state,
  reading,
  onRetry,
  t,
}: {
  title: string;
  state: Nothing;
  reading: Reading | null;
  onRetry: () => void;
  t: T;
}) {
  const navigate = useNavigate();
  const toOverview = () => void navigate({ to: "/overview" });
  const loading = holdsMoves(reading)
    ? readingWords(reading, t)
    : { pose: "thinking" as const, title: t("section.loading") };
  return (
    <>
      <CleanupMasthead words={state === "loading" ? loading : undefined}>
        <MastheadTitle>{title}</MastheadTitle>
        <MastheadAside>
          <AllMoves t={t} />
        </MastheadAside>
      </CleanupMasthead>
      <PageBody page="cleanup">
        {state === "loading" && (
          <div aria-hidden className="flex flex-col gap-2">
            <Skeleton className="h-7 w-1/3" />
            <Skeleton className="h-15" />
            <Skeleton className="h-15" />
            <Skeleton className="h-15" />
          </div>
        )}
        {state === "failed" && (
          <EmptyState role="alert" object="pigeonholes">
            <EmptyStateTitle>{t("section.error")}</EmptyStateTitle>
            <EmptyStateActions>
              <Button onClick={onRetry}>{t("overview.retry")}</Button>
            </EmptyStateActions>
          </EmptyState>
        )}
        {state === "empty" && <EmptyCategoryState onAction={toOverview} />}
      </PageBody>
    </>
  );
}
