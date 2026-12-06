import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import {
  ArchiveIcon,
  BookmarkIcon,
  type LucideIcon,
  MailXIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { actOf, type PlanAct } from "./plan-act.ts";
import type { PlanSummary } from "./section-plan.ts";

const emailsOf = (summary: PlanSummary) => summary.archive.emails + summary.trash.emails;

/** The plan in one line: senders, emails, and the space it frees only when Trash is in it (ADR 0012). */
function headline(summary: PlanSummary, t: T): string {
  return [
    t("section.plan.senders", { count: summary.senders }),
    t("review.row.emails", { count: emailsOf(summary) }),
    summary.trash.bytes > 0
      ? t("section.plan.frees", { size: sizeLabel(summary.trash.bytes, t) })
      : "",
  ]
    .filter((part) => part !== "")
    .join(" · ");
}

/** The act in words, as the bar's button and the confirm button say it. */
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

/** The act with who it comes from: the confirmation's heading. */
function actTitle(act: PlanAct, t: T): string {
  switch (act.kind) {
    case "unsubscribeOnly":
    case "keep":
      return actText(act, t);
    default:
      return t(`section.act.${act.kind}.title`, { count: act.emails, senders: act.senders });
  }
}

function Consequence({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** Where the mail goes and what can be undone, one line per decision, said before anything moves. */
function Consequences({ summary, t }: { summary: PlanSummary; t: T }) {
  const moves = emailsOf(summary) > 0;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0 text-ui">
      {summary.archive.emails > 0 && (
        <Consequence icon={ArchiveIcon}>
          {t("section.confirm.archive", { count: summary.archive.emails })}
        </Consequence>
      )}
      {summary.trash.emails > 0 && (
        <Consequence icon={Trash2Icon}>
          {t("section.confirm.trash", { count: summary.trash.emails })}{" "}
          {summary.trash.bytes > 0 &&
            t("section.confirm.frees", { size: sizeLabel(summary.trash.bytes, t) })}{" "}
          {t("review.confirm.trash.undoNote")}
        </Consequence>
      )}
      {summary.keep.senders > 0 && (
        <Consequence icon={BookmarkIcon}>
          {t("section.confirm.keep", { count: summary.keep.senders })}
        </Consequence>
      )}
      {moves && <Consequence icon={Undo2Icon}>{t("section.confirm.undo")}</Consequence>}
      {summary.unsubscribe.senders > 0 && (
        <Consequence icon={MailXIcon}>
          <strong className="font-medium">
            {t("section.confirm.unsubscribe", { count: summary.unsubscribe.senders })}
          </strong>
        </Consequence>
      )}
    </ul>
  );
}

/**
 * The plan, sticky at the bottom of the section: one line and its act, then one inline confirmation that names the same
 * act and counts, then real progress while it runs. Hidden while the plan is empty.
 */
export function PlanBar({
  summary,
  busy,
  moved,
  onConfirm,
  t,
}: {
  readonly summary: PlanSummary;
  readonly busy: boolean;
  /** Emails moved so far by the running plan. */
  readonly moved: number;
  readonly onConfirm: () => void;
  readonly t: T;
}) {
  const [confirming, setConfirming] = useState(false);
  const total = emailsOf(summary);
  const act = actOf(summary);
  if (summary.senders === 0 && !busy) return null;
  return (
    <section
      aria-label={t("section.plan.label")}
      className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-md"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="m-0 min-w-0 flex-1 text-ui font-semibold" role="status" aria-live="polite">
          {busy ? t("section.plan.moving", { moved, total }) : headline(summary, t)}
        </p>
        {!busy && !confirming && (
          <Button onClick={() => setConfirming(true)}>
            {t("section.act.ask", { act: actText(act, t) })}
          </Button>
        )}
      </div>
      {busy && (
        <progress
          className="h-1 w-full accent-foreground"
          max={Math.max(total, 1)}
          value={Math.min(moved, total)}
          aria-label={t("section.plan.progress")}
        />
      )}
      {confirming && !busy && (
        <div className="flex flex-col gap-3 border-t pt-3">
          <h3 className="m-0 text-body font-semibold">{actTitle(act, t)}</h3>
          <Consequences summary={summary} t={t} />
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                setConfirming(false);
                onConfirm();
              }}
            >
              {actText(act, t)}
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              {t("review.confirm.cancel")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
