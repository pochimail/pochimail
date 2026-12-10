import { Button } from "@pochimail/ui/components/button";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import type { SectionTotals } from "./section-plan.ts";
import type { PlanOutcome } from "./use-section-actions.ts";

function PochiLine({
  state,
  children,
  action,
}: {
  readonly state: "idle" | "thinking" | "celebrate";
  readonly children: ReactNode;
  readonly action: ReactNode;
}) {
  return (
    <section
      data-slot="pochi-line"
      aria-live="polite"
      className="flex flex-wrap items-center gap-x-4 gap-y-3"
    >
      <PochiPresence state={state} size="sm" className="shrink-0" />
      <p className="m-0 min-w-0 flex-1 text-body leading-normal">{children}</p>
      {action}
    </section>
  );
}

function DoneSentence({
  outcome,
  canUndo,
  onUndo,
  t,
}: {
  readonly outcome: PlanOutcome;
  readonly canUndo: boolean;
  readonly onUndo: () => void;
  readonly t: T;
}) {
  return (
    <>
      {t("section.done", { moved: outcome.moved, unsubscribed: outcome.unsubscribed })}
      {outcome.left > 0 ? ` ${t("section.done.left", { count: outcome.left })}` : ""}{" "}
      {canUndo && (
        <Button variant="link" className="h-auto min-h-0 p-0 align-baseline" onClick={onUndo}>
          {t("section.undo")}
        </Button>
      )}
    </>
  );
}

const pickSentence = (type: CleanupType, totals: SectionTotals, t: T): string =>
  totals.sure.senders > 0
    ? t(`section.pochi.${type}`, {
        senders: totals.sure.senders,
        emails: totals.sure.emails,
        size: sizeLabel(totals.sure.sizeBytes ?? 0, t),
      })
    : t("section.pochi.none", { count: totals.call.senders });

function NextSection({ type, t }: { readonly type: CleanupType; readonly t: T }) {
  const moves = useCleanupMoves();
  const next =
    moves.status === "ready"
      ? moves.cleanup.moves.find((move) => move.type !== type)?.type
      : undefined;
  if (next === undefined) return null;
  return (
    <Button asChild variant="secondary">
      <Link to="/type/$typeId" params={{ typeId: next }} search={carryAccount}>
        {t("section.next", { name: t(TYPE_LABELS[next]) })}
      </Link>
    </Button>
  );
}

export function SectionVoice({
  type,
  totals,
  busy,
  senders,
  outcome,
  undone,
  onUndo,
  t,
}: {
  readonly type: CleanupType;
  readonly totals: SectionTotals;
  readonly busy: boolean;
  readonly senders: { readonly preparing: boolean };
  readonly outcome: PlanOutcome | null;
  readonly undone: boolean;
  readonly onUndo: (batchIds: readonly string[]) => void;
  readonly t: T;
}) {
  if (busy || senders.preparing)
    return (
      <PochiLine state="thinking" action={null}>
        {t(busy ? "section.pochi.working" : "section.pochi.preparing")}
      </PochiLine>
    );
  return (
    <PochiLine
      state={outcome === null ? "idle" : "celebrate"}
      action={outcome === null ? null : <NextSection type={type} t={t} />}
    >
      {outcome === null ? (
        pickSentence(type, totals, t)
      ) : (
        <DoneSentence
          outcome={outcome}
          canUndo={outcome.batchIds.length > 0 && !undone}
          onUndo={() => onUndo(outcome.batchIds)}
          t={t}
        />
      )}
    </PochiLine>
  );
}
