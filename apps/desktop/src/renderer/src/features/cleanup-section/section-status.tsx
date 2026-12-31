import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { DoneSentence } from "#renderer/lib/done-sentence.tsx";
import { withMove } from "#renderer/lib/nav-search.ts";
import type { PlanOutcome } from "#renderer/lib/plan-runner.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import type { UndoCounts } from "#renderer/lib/use-undo-batches.ts";

function StatusLine({
  children,
  action,
  ...props
}: ComponentProps<"section"> & { readonly action: ReactNode }) {
  return (
    <section
      data-slot="section-status"
      aria-live="polite"
      className="flex flex-wrap items-center gap-x-4 gap-y-3"
      {...props}
    >
      <p className="m-0 min-w-0 flex-[1_1_20rem] text-body leading-normal">{children}</p>
      {action}
    </section>
  );
}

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

export function SectionStatus({
  type,
  busy,
  senders,
  outcome,
  undo,
  onUndo,
}: {
  readonly type: CleanupType;
  readonly busy: boolean;
  readonly senders: { readonly preparing: boolean };
  readonly outcome: PlanOutcome | null;
  readonly undo: UndoCounts | undefined;
  readonly onUndo: (batchIds: readonly string[]) => void;
}) {
  const t = useT();
  if (busy || senders.preparing)
    return (
      <StatusLine action={null} aria-busy="true">
        {t(busy ? "section.pochi.working" : "section.pochi.preparing")}
      </StatusLine>
    );
  if (outcome === null) return null;
  return (
    <StatusLine action={<NextSection type={type} />}>
      <DoneSentence outcome={outcome} undo={undo} onUndo={() => onUndo(outcome.batchIds)} />
    </StatusLine>
  );
}
