import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { useToastLift } from "@pochimail/ui/components/sonner";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type ReactNode, useState } from "react";
import { PANEL_FOOT } from "#renderer/lib/panel-parts.tsx";
import { EmailsMoveToo, UnsubscribeConfirm } from "#renderer/lib/unsubscribe-confirm.tsx";
import { useMoveSheet } from "./move-sheet.ts";
import { actOf, type PlanAct } from "./plan-act.ts";
import type { PlanSummary } from "./section-plan.ts";
import type { SectionActions } from "./use-section-actions.ts";
import type { OutsideTotals } from "./use-section-data.ts";

const emailsOf = (summary: PlanSummary) => summary.archive.emails + summary.trash.emails;

function actText(act: PlanAct, t: T): string {
  switch (act.kind) {
    case "unsubscribeOnly":
      return t("section.act.unsubscribeOnly", { senders: act.senders });
    case "keep":
      return t("section.act.keep", { senders: act.senders });
    default:
      return t(`section.act.${act.kind}`, { count: act.emails });
  }
}

function actTitle(act: PlanAct, t: T): string {
  switch (act.kind) {
    case "unsubscribeOnly":
    case "keep":
      return actText(act, t);
    default:
      return t(`section.act.${act.kind}.title`, { count: act.emails, senders: act.senders });
  }
}

function UndoLine() {
  const t = useT();
  const days = t("section.impact.undo.days");
  const [before = "", after = ""] = t("section.impact.undo", { days }).split(days);
  return (
    <p className="m-0 flex items-center gap-2 text-caption text-muted-foreground">
      <Icon name="undo" className="size-4" />
      <span className="min-w-0">
        {before}
        <strong className="font-semibold text-foreground">{days}</strong>
        {after}
      </span>
    </p>
  );
}

/** The foot of a move's panel, where what is about to happen is said and confirmed. */
function PlanFoot({ children }: { readonly children: ReactNode }) {
  const t = useT();
  const lift = useToastLift();
  return (
    <section ref={lift} aria-label={t("section.plan.label")} className={PANEL_FOOT}>
      {children}
    </section>
  );
}

// Module level, so it takes focus once, when the question appears.
function PlanFailed({ onRetry }: { readonly onRetry: () => void }) {
  const t = useT();
  return (
    <PlanFoot>
      <p role="alert" className="m-0 text-body">
        {t("section.plan.failed")}
      </p>
      <Button variant="secondary" className="self-end" onClick={onRetry}>
        {t("overview.retry")}
      </Button>
    </PlanFoot>
  );
}

function PlanProgress({
  summary,
  moved,
}: {
  readonly summary: PlanSummary;
  readonly moved: number;
}) {
  const t = useT();
  const total = emailsOf(summary);
  return (
    <>
      <h3 className="m-0 text-section font-semibold text-balance" aria-live="polite">
        {t("section.plan.moving", { moved, total })}
      </h3>
      <progress
        className="h-1 w-full accent-foreground"
        max={Math.max(total, 1)}
        value={Math.min(moved, total)}
        aria-label={t("section.plan.progress")}
      />
    </>
  );
}

function PlanActions({
  summary,
  ready,
  onCancel,
  onConfirm,
}: {
  readonly summary: PlanSummary;
  readonly ready: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}) {
  const t = useT();
  const total = emailsOf(summary);
  const act = actOf(summary);
  const [confirming, setConfirming] = useState(false);
  const final = summary.unsubscribe.senders > 0;
  if (confirming && final)
    return (
      <UnsubscribeConfirm
        title={actTitle(act, t)}
        action={actText(act, t)}
        senders={summary.unsubscribe.senders}
        ready={ready}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onConfirm();
        }}
      >
        {total > 0 && <EmailsMoveToo />}
      </UnsubscribeConfirm>
    );
  return (
    <>
      {!final && total > 0 && <UndoLine />}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {t("review.confirm.cancel")}
        </Button>
        <Button
          disabled={!ready}
          onClick={(event) => {
            if (event.detail >= 2) return;
            if (final) setConfirming(true);
            else onConfirm();
          }}
        >
          {actText(act, t)}
          {final && "…"}
        </Button>
      </div>
    </>
  );
}

/** The foot of a move's list: the plan to confirm, its progress, or why it cannot be counted. */
export function PlanBar({
  summary,
  actions,
  outside,
  onConfirm,
}: {
  readonly summary: PlanSummary | null;
  readonly actions: SectionActions;
  readonly outside: OutsideTotals;
  readonly onConfirm: (counted: PlanSummary) => void;
}) {
  const { close } = useMoveSheet();
  if (outside.failed) {
    return <PlanFailed onRetry={outside.retry} />;
  }
  const busy = actions.apply.isPending;
  if (summary === null || (!busy && summary.senders === 0)) return null;
  return (
    <PlanFoot>
      {busy && <PlanProgress summary={summary} moved={actions.moved} />}
      {!busy && (
        <PlanActions
          summary={summary}
          ready={outside.fresh}
          onCancel={close}
          onConfirm={() => onConfirm(summary)}
        />
      )}
    </PlanFoot>
  );
}
