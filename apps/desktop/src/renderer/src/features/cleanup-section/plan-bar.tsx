import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { useToastLift } from "@pochimail/ui/components/sonner";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { actOf, type PlanAct } from "./plan-act.ts";
import { InlineConfirm } from "./protected-confirm.tsx";
import type { PlanSummary } from "./section-plan.ts";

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

const FOOT =
  "sticky -bottom-6.5 z-10 -mx-7 mt-auto -mb-6.5 flex flex-col gap-3 border-t bg-card px-7 py-4";

// Module level, so it takes focus once, when the question appears.
const takeFocus = (button: HTMLButtonElement | null) => button?.focus();

export function PlanFailed({ onRetry }: { readonly onRetry: () => void }) {
  const t = useT();
  const lift = useToastLift();
  return (
    <section ref={lift} aria-label={t("section.plan.label")} className={FOOT}>
      <p role="alert" className="m-0 text-body">
        {t("section.plan.failed")}
      </p>
      <Button variant="secondary" className="self-end" onClick={onRetry}>
        {t("overview.retry")}
      </Button>
    </section>
  );
}

export function PlanBar({
  summary,
  busy,
  ready,
  moved,
  onCancel,
  onConfirm,
}: {
  readonly summary: PlanSummary;
  readonly busy: boolean;
  readonly ready: boolean;
  readonly moved: number;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}) {
  const t = useT();
  const lift = useToastLift();
  const total = emailsOf(summary);
  const act = actOf(summary);
  const [confirming, setConfirming] = useState(false);
  const final = summary.unsubscribe.senders > 0;
  if (summary.senders === 0 && !busy) return null;
  return (
    <section ref={lift} aria-label={t("section.plan.label")} className={FOOT}>
      {busy && (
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
      )}
      {!busy && confirming && final && (
        <InlineConfirm className="justify-end">
          <p className="m-0 w-full text-body">
            <strong className="block font-semibold">{actTitle(act, t)}</strong>
            {t("section.confirm.unsubscribe", { count: summary.unsubscribe.senders })}
            {total > 0 && <span className="block">{t("section.confirm.moved")}</span>}
          </p>
          <Button ref={takeFocus} variant="secondary" onClick={() => setConfirming(false)}>
            {t("review.confirm.cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={!ready}
            onClick={() => {
              setConfirming(false);
              onConfirm();
            }}
          >
            {actText(act, t)}
          </Button>
        </InlineConfirm>
      )}
      {!busy && !(confirming && final) && (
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
      )}
    </section>
  );
}
