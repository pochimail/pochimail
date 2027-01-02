import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { DoneSentence } from "#renderer/lib/done-sentence.tsx";
import { withMove } from "#renderer/lib/nav-search.ts";
import type { PlanOutcome } from "#renderer/lib/plan-runner.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import type { UndoCounts } from "#renderer/lib/use-undo-batches.ts";

function NextSection({ type }: { readonly type: CleanupType }) {
  const t = useT();
  const moves = useCleanupMoves();
  const next =
    moves.status === "ready"
      ? moves.cleanup.moves.find((move) => move.type !== type)?.type
      : undefined;
  if (next === undefined) return null;
  return (
    <Button asChild variant="secondary">
      <Link to="." search={withMove(next)}>
        {t("section.next", { name: t(TYPE_LABELS[next]) })}
      </Link>
    </Button>
  );
}

const WORKING = { moving: "section.pochi.working", preparing: "section.pochi.preparing" } as const;

/** One live line over a move's list: what is under way, else what the last run did. */
export function SectionStatus({
  type,
  working,
  outcome,
  undo,
  onUndo,
}: {
  readonly type: CleanupType;
  readonly working: "moving" | "preparing" | undefined;
  readonly outcome: PlanOutcome | null;
  readonly undo: UndoCounts | undefined;
  readonly onUndo: (batchIds: readonly string[]) => void;
}) {
  const t = useT();
  if (working === undefined && outcome === null) return null;
  return (
    <section
      data-slot="section-status"
      aria-live="polite"
      aria-busy={working === undefined ? undefined : true}
      className="flex flex-wrap items-center gap-x-4 gap-y-3"
    >
      <p className="m-0 min-w-0 flex-[1_1_20rem] text-body leading-normal">
        {working !== undefined && t(WORKING[working])}
        {working === undefined && outcome !== null && (
          <DoneSentence outcome={outcome} undo={undo} onUndo={() => onUndo(outcome.batchIds)} />
        )}
      </p>
      {working === undefined && <NextSection type={type} />}
    </section>
  );
}
