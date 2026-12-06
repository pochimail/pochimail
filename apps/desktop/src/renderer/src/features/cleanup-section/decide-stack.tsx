import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { type Decision, rowKey, type SectionRow } from "./section-plan.ts";
import { useRowNames } from "./sender-names.ts";
import { WeeklyChart } from "./weekly-chart.tsx";

const CHOICES: readonly { decision: Decision; key?: string }[] = [
  { decision: "keep" },
  { decision: "archive", key: "E" },
  { decision: "unsubscribe", key: "U" },
  { decision: "trash", key: "#" },
];

/**
 * The senders that are the person's call, one card at a time, biggest first: each decision goes into the plan and
 * nothing moves until the plan is confirmed.
 */
export function DecideStack({
  type,
  rows,
  index,
  decisionOf,
  onDecide,
  onMove,
  onClose,
  t,
}: {
  readonly type: EmailType;
  readonly rows: readonly SectionRow[];
  readonly index: number;
  readonly decisionOf: (row: SectionRow) => Decision | null;
  readonly onDecide: (row: SectionRow, decision: Decision) => void;
  /** Goes to another card: +1 skips, -1 goes back. */
  readonly onMove: (step: number) => void;
  readonly onClose: () => void;
  readonly t: T;
}) {
  const row = rows[index];
  const { nameOf } = useRowNames(row === undefined ? [] : [row]);
  const decided = rows.filter((each) => decisionOf(each) !== null).length;
  return (
    <section aria-label={t("section.stack.label")} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="m-0 min-w-0 flex-1 text-ui" role="status">
          {t("section.stack.progress", { decided, count: rows.length })}
        </p>
        <Button variant="ghost" onClick={onClose}>
          {t("section.stack.done")}
        </Button>
      </div>
      {row === undefined ? (
        <p className="m-0 text-body text-muted-foreground">{t("section.stack.empty")}</p>
      ) : (
        <article
          key={rowKey(row)}
          className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-sm motion-safe:animate-in motion-safe:fade-in"
        >
          <header className="flex flex-col gap-1">
            <h2 className="m-0 truncate font-display text-title-sm">{nameOf(row) ?? "…"}</h2>
            <p className="m-0 text-ui text-muted-foreground">
              {[
                t("review.row.emails", { count: row.emails }),
                row.opened > 0
                  ? t("section.row.opened", { count: row.opened })
                  : t("section.row.neverOpened"),
                row.sizeBytes === null ? "" : sizeLabel(row.sizeBytes, t),
              ]
                .filter((part) => part !== "")
                .join(" · ")}
            </p>
          </header>
          <WeeklyChart row={row} type={type} t={t} />
          <div className="grid grid-cols-2 gap-2 @tablet:grid-cols-4">
            {CHOICES.filter(
              (c) => c.decision !== "unsubscribe" || (row.canUnsubscribe && !row.kept),
            ).map(({ decision, key }) => (
              <Button
                key={decision}
                variant="secondary"
                aria-pressed={decisionOf(row) === decision}
                aria-keyshortcuts={key}
                className="aria-pressed:border-pick aria-pressed:text-pick-ink"
                onClick={() => {
                  onDecide(row, decision);
                  onMove(1);
                }}
              >
                {t(`section.action.${decision}`)}
              </Button>
            ))}
          </div>
          <p className="m-0 text-caption text-muted-foreground">{t("section.stack.keys")}</p>
        </article>
      )}
    </section>
  );
}
