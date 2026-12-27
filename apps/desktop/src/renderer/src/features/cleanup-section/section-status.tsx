import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useCleanupMoves } from "#renderer/lib/use-cleanup-moves.ts";
import type { PlanOutcome } from "./plan-runner.ts";
import type { SectionTotals } from "./section-plan.ts";
import type { UndoCounts } from "./use-section-actions.ts";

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

const takeLostFocus = (line: HTMLElement | null) => {
  if (document.activeElement === document.body) line?.focus();
};

function DoneSentence({
  outcome,
  undo,
  onUndo,
  t,
}: {
  readonly outcome: PlanOutcome;
  readonly undo: UndoCounts | undefined;
  readonly onUndo: () => void;
  readonly t: T;
}) {
  const restored =
    undo !== undefined &&
    undo.failed === 0 &&
    undo.notApplied === 0 &&
    undo.irreversible <= outcome.finalUnsubscribes;
  const counts = { moved: outcome.moved, unsubscribed: outcome.unsubscribed };
  const left = [
    outcome.notUnsubscribed > 0
      ? ` ${t("section.done.notUnsubscribed", { count: outcome.notUnsubscribed })}`
      : "",
    outcome.left > 0 ? ` ${t("section.done.left", { count: outcome.left })}` : "",
  ].join("");
  const waiting = outcome.waiting > 0 ? t("section.done.waiting", { count: outcome.waiting }) : "";
  const moved = outcome.moved > 0 || outcome.unsubscribed > 0;
  // "Done" would be wrong when everything is still waiting.
  const done =
    waiting === ""
      ? t("section.done", counts)
      : [moved ? t("section.done", counts) : "", waiting].filter(Boolean).join(" ");
  return (
    <>
      <span
        key={undo === undefined ? "done" : "undone"}
        ref={takeLostFocus}
        tabIndex={-1}
        className="rounded-bar outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {undo === undefined && `${done}${left}`}
        {restored && t("section.undone", counts)}
        {undo !== undefined && !restored && t("section.undo.partly")}
      </span>{" "}
      {!restored && outcome.batchIds.length > 0 && (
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

export function SectionStatus({
  type,
  totals,
  busy,
  senders,
  outcome,
  undo,
  onUndo,
  t,
}: {
  readonly type: CleanupType;
  readonly totals: SectionTotals;
  readonly busy: boolean;
  readonly senders: { readonly preparing: boolean };
  readonly outcome: PlanOutcome | null;
  readonly undo: UndoCounts | undefined;
  readonly onUndo: (batchIds: readonly string[]) => void;
  readonly t: T;
}) {
  if (busy || senders.preparing)
    return (
      <StatusLine action={null} aria-busy="true">
        {t(busy ? "section.pochi.working" : "section.pochi.preparing")}
      </StatusLine>
    );
  return (
    <StatusLine action={outcome === null ? null : <NextSection type={type} t={t} />}>
      {outcome === null ? (
        pickSentence(type, totals, t)
      ) : (
        <DoneSentence outcome={outcome} undo={undo} onUndo={() => onUndo(outcome.batchIds)} t={t} />
      )}
    </StatusLine>
  );
}
