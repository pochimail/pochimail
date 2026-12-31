import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Icon } from "@pochimail/ui/components/icon";
import { LedgerCount, LedgerLabel, LedgerRow } from "@pochimail/ui/components/ledger-row";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";

export function MoveList({ onPick }: { readonly onPick: (type: CleanupType) => void }) {
  const t = useT();
  const navigate = useNavigate();
  const moves = useCleanupMoves();
  if (moves.status === "error")
    return (
      <EmptyState role="alert" object="pigeonholes">
        <EmptyStateTitle>{t("cleanup.error")}</EmptyStateTitle>
        <EmptyStateActions>
          <Button onClick={moves.retry}>{t("overview.retry")}</Button>
        </EmptyStateActions>
      </EmptyState>
    );
  if (moves.status === "pending") {
    return <Skeleton className="h-30" />;
  }
  if (moves.status !== "ready" || moves.cleanup.moves.length === 0)
    return <EmptyCategoryState onAction={() => void navigate({ to: "/overview" })} />;
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {moves.cleanup.moves.map((move) => (
        <LedgerRow key={move.type} className="relative rounded-sm hover:bg-accent">
          <LedgerLabel>
            <button type="button" className={cn(ROW_ACTION)} onClick={() => onPick(move.type)}>
              {t(TYPE_LABELS[move.type])}
            </button>
          </LedgerLabel>
          <LedgerCount>
            {move.emails} {t("cleanup.move.emails", { count: move.emails })}
          </LedgerCount>
          <Icon name="chev" className="size-4 self-center text-muted-foreground" />
        </LedgerRow>
      ))}
    </ul>
  );
}
