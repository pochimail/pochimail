import { Button } from "@pochimail/ui/components/button";
import { useToastLift } from "@pochimail/ui/components/sonner";
import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { Link } from "@tanstack/react-router";
import { ArchiveIcon, type LucideIcon, MailXIcon, Undo2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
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

const noteOf = (...parts: string[]) => parts.filter((part) => part !== "").join(" · ");

function useSegments(summary: PlanSummary, t: T): SpaceSegment[] {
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
  return [
    ...segment(
      unsubscribes ? "unsubscribe" : "archive",
      archive.emails,
      t("section.impact.leave"),
      noteOf(
        t("section.plan.senders", { count: archive.senders }),
        t(unsubscribes ? "section.impact.toUnsubscribe" : "section.impact.toArchive"),
      ),
    ),
    ...segment(
      "trash",
      trash.emails,
      t("section.impact.trash"),
      noteOf(
        t("section.plan.senders", { count: trash.senders }),
        t("section.impact.toTrash"),
        trash.bytes > 0 ? t("section.plan.frees", { size: sizeLabel(trash.bytes, t) }) : "",
      ),
    ),
    ...segment(
      "kept",
      stays.emails,
      t("section.impact.stay"),
      stays.one === null
        ? t("section.impact.stays", { count: stays.senders })
        : t(stays.one.kept ? "section.impact.kept" : "section.impact.out", {
            name: nameOf(stays.one.row) ?? t("review.row.unknownSender"),
          }),
    ),
  ];
}

function Impact({ summary, t }: { readonly summary: PlanSummary; readonly t: T }) {
  const segments = useSegments(summary, t);
  if (segments.length === 0) return null;
  return (
    <SpaceBar total={segments.reduce((sum, segment) => sum + segment.value, 0)} segments={segments}>
      {t("section.impact.summary")}
    </SpaceBar>
  );
}

function FootLine({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2">
      <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function UndoLine({ t }: { readonly t: T }) {
  const days = t("section.impact.undo.days");
  const [before = "", after = ""] = t("section.impact.undo", { days }).split(days);
  return (
    <FootLine icon={Undo2Icon}>
      {before}
      <strong className="font-semibold text-foreground">{days}</strong>
      {after}
    </FootLine>
  );
}

function Foot({ summary, t }: { readonly summary: PlanSummary; readonly t: T }) {
  return (
    <ul className="m-0 flex min-w-0 flex-[1_1_18rem] list-none flex-wrap gap-x-5.5 gap-y-2 p-0 text-caption text-muted-foreground">
      {emailsOf(summary) > 0 && <UndoLine t={t} />}
      {summary.archive.emails > 0 && (
        <FootLine icon={ArchiveIcon}>{t("section.impact.searchable")}</FootLine>
      )}
      {summary.unsubscribe.senders > 0 && (
        <FootLine icon={MailXIcon}>
          <strong className="font-semibold text-foreground">
            {t("section.confirm.unsubscribe", { count: summary.unsubscribe.senders })}
          </strong>
        </FootLine>
      )}
    </ul>
  );
}

export function PlanFailed({ onRetry, t }: { readonly onRetry: () => void; readonly t: T }) {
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
  moved,
  onConfirm,
  t,
}: {
  readonly summary: PlanSummary;
  readonly busy: boolean;
  readonly ready: boolean;
  readonly moved: number;
  readonly onConfirm: () => void;
  readonly t: T;
}) {
  const lift = useToastLift();
  const total = emailsOf(summary);
  const act = actOf(summary);
  if (summary.senders === 0 && !busy) return null;
  return (
    <section
      ref={lift}
      aria-label={t("section.plan.label")}
      className="sticky bottom-4 z-10 flex flex-col gap-2.5 rounded-xl border bg-card px-4.5 py-4 shadow-(--float-shadow)"
    >
      <h2 className="m-0 text-section font-semibold text-balance" aria-live="polite">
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
          <Impact summary={summary} t={t} />
          <div className="mt-1 flex flex-wrap items-center gap-x-5.5 gap-y-3 border-t pt-3">
            <Foot summary={summary} t={t} />
            <div className="ml-auto flex flex-wrap gap-2">
              <Button asChild variant="ghost">
                <Link to="/cleanup" search={carryAccount}>
                  {t("review.confirm.cancel")}
                </Link>
              </Button>
              <Button
                disabled={!ready}
                onClick={(event) => {
                  if (event.detail < 2) onConfirm();
                }}
              >
                {actText(act, t)}
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
