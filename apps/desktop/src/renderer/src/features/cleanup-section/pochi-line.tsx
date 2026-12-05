import { Button } from "@pochimail/ui/components/button";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { carryAccount } from "../../lib/nav-search.ts";
import { sizeLabel } from "../../lib/size-label.ts";
import { TYPE_LABELS } from "../../lib/type-labels.ts";
import type { CleanupType, SectionTotals } from "./section-plan.ts";
import type { PlanOutcome } from "./use-section-actions.ts";

/** The section after this one, once its plan is done: alerts, newsletters, promotions, then none. */
const NEXT: Record<CleanupType, CleanupType | null> = {
  notification: "newsletter",
  newsletter: "promotion",
  promotion: null,
};

/** Pochi next to the one thing he says about this section, with at most one action. */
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

/** "Done": what the plan did, with its Undo in the sentence; an unsubscribe cannot be taken back (ADR 0013). */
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

/** What Pochi says before anything is decided: his pre-picks in one sentence, or that the senders are the person's call. */
const pickSentence = (type: CleanupType, totals: SectionTotals, t: T): string =>
  totals.sure.senders > 0
    ? t(`section.pochi.${type}`, {
        senders: totals.sure.senders,
        emails: totals.sure.emails,
        size: sizeLabel(totals.sure.sizeBytes ?? 0, t),
      })
    : t("section.pochi.none", { count: totals.call.senders });

/** The link to the next section once a plan is done, else the one-by-one stack while senders wait for the person. */
function VoiceAction({
  type,
  done,
  onOneByOne,
  t,
}: {
  readonly type: CleanupType;
  readonly done: boolean;
  readonly onOneByOne: (() => void) | undefined;
  readonly t: T;
}) {
  const next = NEXT[type];
  if (done && next !== null)
    return (
      <Button asChild variant="secondary">
        <Link to="/type/$typeId" params={{ typeId: next }} search={carryAccount}>
          {t("section.next", { name: t(TYPE_LABELS[next]) })}
        </Link>
      </Button>
    );
  if (done || onOneByOne === undefined) return null;
  return (
    <Button variant="ghost" onClick={onOneByOne}>
      {t("section.group.oneByOne")}
    </Button>
  );
}

/** Pochi's line for a section: his picks, then thinking while the plan runs, then what it did with its Undo. */
export function SectionVoice({
  type,
  totals,
  busy,
  senders,
  outcome,
  undone,
  onUndo,
  onOneByOne,
  t,
}: {
  readonly type: CleanupType;
  readonly totals: SectionTotals;
  readonly busy: boolean;
  /** The senders' domains being learned, or the last run failed with a way to try again. */
  readonly senders: {
    readonly preparing: boolean;
    readonly failed: boolean;
    readonly retry: () => void;
  };
  readonly outcome: PlanOutcome | null;
  /** The plan was taken back: Undo is gone. */
  readonly undone: boolean;
  readonly onUndo: (batchIds: readonly string[]) => void;
  /** Opens the one-by-one stack; left out while it is open or nobody is the person's call. */
  readonly onOneByOne: (() => void) | undefined;
  readonly t: T;
}) {
  if (busy || senders.preparing)
    return (
      <PochiLine state="thinking" action={null}>
        {t(busy ? "section.pochi.working" : "section.pochi.preparing")}
      </PochiLine>
    );
  if (senders.failed && outcome === null)
    return (
      <PochiLine
        state="idle"
        action={
          <Button variant="ghost" onClick={senders.retry}>
            {t("overview.retry")}
          </Button>
        }
      >
        {`${pickSentence(type, totals, t)} ${t("section.pochi.indexFailed")}`}
      </PochiLine>
    );
  return (
    <PochiLine
      state={outcome === null ? "idle" : "celebrate"}
      action={<VoiceAction type={type} done={outcome !== null} onOneByOne={onOneByOne} t={t} />}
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
