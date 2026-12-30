import { Button } from "@pochimail/ui/components/button";
import { DialogDescription } from "@pochimail/ui/components/dialog";
import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { useToastLift } from "@pochimail/ui/components/sonner";
import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { ConfirmDialog } from "#renderer/lib/confirm-dialog.tsx";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { actOf, type PlanAct } from "./plan-act.ts";
import type { PlanSummary } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";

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

function useSegments(summary: PlanSummary): SpaceSegment[] {
  const t = useT();
  const locale = useLocale();
  const { archive, trash, unsubscribe, stays } = summary;
  const { nameOf } = useRowNames(stays.one === null ? [] : [stays.one.row]);
  const segment = (
    pattern: SpaceSegment["pattern"],
    value: number,
    label: string,
    note: string,
  ): SpaceSegment[] =>
    value > 0
      ? [{ id: pattern, pattern, value, valueLabel: value.toLocaleString(locale), label, note }]
      : [];
  const unsubscribes = unsubscribe.senders > 0 && unsubscribe.senders === archive.senders;
  const sendersNote = (count: number) => t("section.plan.senders", { count });
  return [
    ...segment(
      unsubscribes ? "unsubscribe" : "archive",
      archive.emails,
      t("section.impact.leave"),
      sendersNote(archive.senders),
    ),
    ...segment("trash", trash.emails, t("section.impact.trash"), sendersNote(trash.senders)),
    ...segment(
      "kept",
      stays.emails,
      t("section.impact.stay"),
      stays.one === null
        ? sendersNote(stays.senders)
        : (nameOf(stays.one.row) ?? t("review.row.unknownSender")),
    ),
  ];
}

function Impact({ summary }: { readonly summary: PlanSummary }) {
  const t = useT();
  const segments = useSegments(summary);
  if (segments.length === 0) return null;
  return (
    <SpaceBar total={segments.reduce((sum, segment) => sum + segment.value, 0)} segments={segments}>
      {t("section.impact.summary")}
    </SpaceBar>
  );
}

function FootLine({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2">
      <Icon name={icon} className="size-4 text-muted-foreground" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function UndoLine() {
  const t = useT();
  const days = t("section.impact.undo.days");
  const [before = "", after = ""] = t("section.impact.undo", { days }).split(days);
  return (
    <FootLine icon="undo">
      {before}
      <strong className="font-semibold text-foreground">{days}</strong>
      {after}
    </FootLine>
  );
}

function Foot({ summary }: { readonly summary: PlanSummary }) {
  const t = useT();
  return (
    <ul className="m-0 flex min-w-0 flex-[1_1_18rem] list-none flex-wrap gap-x-5.5 gap-y-2 p-0 text-caption text-muted-foreground">
      {emailsOf(summary) > 0 && <UndoLine />}
      {summary.unsubscribe.senders > 0 && (
        <FootLine icon="unsub">
          <strong className="font-semibold text-foreground">
            {t("section.confirm.unsubscribe", { count: summary.unsubscribe.senders })}
          </strong>
        </FootLine>
      )}
    </ul>
  );
}

export function PlanFailed({ onRetry }: { readonly onRetry: () => void }) {
  const t = useT();
  const lift = useToastLift();
  return (
    <section
      ref={lift}
      aria-label={t("section.plan.label")}
      className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4.5 py-4 shadow-(--float-shadow)"
    >
      <p role="alert" className="m-0 min-w-0 flex-1 text-body">
        {t("section.plan.failed")}
      </p>
      <Button variant="secondary" onClick={onRetry}>
        {t("overview.retry")}
      </Button>
    </section>
  );
}

export function PlanBar({
  summary,
  busy,
  ready,
  stale,
  moved,
  onConfirm,
}: {
  readonly summary: PlanSummary;
  readonly busy: boolean;
  readonly ready: boolean;
  readonly stale: boolean;
  readonly moved: number;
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
    <section
      ref={lift}
      aria-label={t("section.plan.label")}
      className="sticky bottom-4 z-10 flex animate-in flex-col gap-2.5 rounded-xl border bg-card px-4.5 py-4 shadow-(--float-shadow) duration-(--duration-panel) ease-(--ease-out) fade-in-0"
    >
      <h2
        className="m-0 text-section font-semibold text-balance"
        aria-live={stale && !busy ? "off" : "polite"}
      >
        {busy ? t("section.plan.moving", { moved, total }) : actTitle(act, t)}
      </h2>
      {busy ? (
        <progress
          className="h-1 w-full accent-foreground"
          max={Math.max(total, 1)}
          value={Math.min(moved, total)}
          aria-label={t("section.plan.progress")}
        />
      ) : (
        <>
          <Impact summary={summary} />
          <div className="mt-1 flex flex-wrap items-center gap-x-5.5 gap-y-3 border-t pt-3">
            <Foot summary={summary} />
            <div className="ml-auto flex flex-wrap gap-2">
              <Button asChild variant="ghost">
                <Link to="/cleanup" search={carryAccount}>
                  {t("review.confirm.cancel")}
                </Link>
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
          </div>
        </>
      )}
      {confirming && final && (
        <ConfirmDialog
          title={actTitle(act, t)}
          cancel={t("review.confirm.cancel")}
          confirm={actText(act, t)}
          busy={!ready}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            onConfirm();
          }}
        >
          <DialogDescription>
            {t("section.confirm.unsubscribe", { count: summary.unsubscribe.senders })}
            {total > 0 && <span className="block">{t("section.confirm.moved")}</span>}
          </DialogDescription>
        </ConfirmDialog>
      )}
    </section>
  );
}
