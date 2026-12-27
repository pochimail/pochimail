import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { Sheet, SheetContent, SheetTitle } from "@pochimail/ui/components/sheet";
import { toast } from "@pochimail/ui/components/sonner";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useCallback, useState, useSyncExternalStore } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useMoving } from "#renderer/lib/query/review-queries.ts";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { type Decision, rowKey, type SectionRow } from "./section-plan.ts";
import { SenderMore } from "./sender-more.tsx";
import { useRowNames } from "./sender-names.ts";
import { useSenderActions } from "./use-sender-actions.ts";
import { WeeklyChart } from "./weekly-chart.tsx";

const DECISIONS: readonly Decision[] = ["keep", "archive", "unsubscribe", "trash"];

export function usePanelPlace() {
  const [columns, setColumns] = useState<HTMLElement | null>(null);
  const subscribe = useCallback(
    (changed: () => void) => {
      if (columns === null || typeof ResizeObserver === "undefined") return () => {};
      const observer = new ResizeObserver(changed);
      observer.observe(columns);
      return () => observer.disconnect();
    },
    [columns],
  );
  const inSheet = useSyncExternalStore(
    subscribe,
    () =>
      columns !== null &&
      getComputedStyle(columns).getPropertyValue("--sender-panel").trim() === "sheet",
  );
  return { columnsRef: setColumns, inSheet };
}

function SenderPanel({
  row,
  name,
  type,
  decision,
  gmailAccount,
  onDecide,
  onClose,
  onLeft,
  t,
}: {
  readonly row: SectionRow;
  readonly name: string;
  readonly type: EmailType;
  readonly decision: Decision | null;
  readonly gmailAccount: string | undefined;
  readonly onDecide: (decision: Decision | null) => void;
  readonly onClose: () => void;
  readonly onLeft: (row: SectionRow) => void;
  readonly t: T;
}) {
  const [accepted, setAccepted] = useState(false);
  const { unkeep } = useSenderActions(type, onLeft);
  const busy = useMoving();
  const confirmed =
    row.confidence !== "protected" || accepted || (decision !== null && decision !== "keep");
  const offered = DECISIONS.filter((d) => d !== "unsubscribe" || (row.canUnsubscribe && !row.kept));
  const domain = row.domain;
  return (
    <section
      aria-label={name}
      ref={(panel) => panel?.scrollIntoView({ block: "nearest" })}
      className="flex min-w-0 scroll-mb-32 flex-col gap-3 self-start rounded-xl border bg-card p-4 shadow-sm in-data-[slot=sheet-content]:self-stretch in-data-[slot=sheet-content]:border-0 in-data-[slot=sheet-content]:p-0 in-data-[slot=sheet-content]:shadow-none @desktop:sticky @desktop:top-4"
    >
      <header className="flex items-start gap-2 in-data-[slot=sheet-content]:pr-10">
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="m-0 truncate text-section font-semibold">{name}</h2>
          <p className="m-0 text-caption text-muted-foreground">
            {[
              t("review.row.emails", { count: row.emails }),
              row.opened > 0
                ? t("section.row.opened", { count: row.opened })
                : t("section.row.neverOpened"),
              row.sizeBytes === null ? "" : sizeLabel(row.sizeBytes, t),
            ]
              .filter((part) => part !== "")
              .join(t("list.separator"))}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="in-data-[slot=sheet-content]:hidden"
          aria-label={t("section.panel.close")}
          onClick={onClose}
        >
          <Icon name="x" />
        </Button>
      </header>
      <WeeklyChart row={row} type={type} t={t} />
      {confirmed ? (
        <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
          <legend className="sr-only">{t("section.panel.decide")}</legend>
          {offered.map((each) => (
            <Button
              key={each}
              size="sm"
              variant="secondary"
              aria-pressed={decision === each}
              className="aria-pressed:border-pick aria-pressed:text-pick-ink"
              onClick={() => onDecide(decision === each ? null : each)}
            >
              {t(`section.action.${each}`)}
            </Button>
          ))}
        </fieldset>
      ) : (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <p className="m-0 min-w-0 flex-1 text-caption">
            {t("section.protected.confirm", { count: row.emails })}
          </p>
          <Button size="sm" variant="secondary" onClick={() => setAccepted(true)}>
            {t("section.protected.pick")}
          </Button>
        </div>
      )}
      {row.kept && (
        <Button
          size="sm"
          variant="secondary"
          className="self-start"
          disabled={busy}
          onClick={() => unkeep.mutate({ row, name })}
        >
          {t("section.panel.unkeep")}
        </Button>
      )}
      {gmailAccount !== undefined && domain !== null && row.senderKey.startsWith("d:") && (
        <Button
          variant="link"
          className="self-start px-0"
          onClick={() =>
            void window.pochimail
              .openGmailSearch({ account: gmailAccount, domain })
              .catch((error) => {
                logFailure("gmail.open", error);
                toast.error(t("section.panel.gmailFailed"));
              })
          }
        >
          {t("section.panel.gmail")}
          <Icon name="ext" className="size-4" />
        </Button>
      )}
      <SenderMore row={row} type={type} onLeft={onLeft} t={t} />
    </section>
  );
}

export function OpenedSender({
  row,
  accounts,
  type,
  decisionOf,
  onDecide,
  onClose,
  onLeft,
  inSheet,
  t,
}: {
  readonly row: SectionRow | null;
  readonly accounts: readonly { id: string; provider: string; displayName: string }[];
  readonly type: EmailType;
  readonly decisionOf: (row: SectionRow) => Decision | null;
  readonly onDecide: (row: SectionRow, decision: Decision | null) => void;
  readonly onClose: () => void;
  readonly onLeft: (row: SectionRow) => void;
  readonly inSheet: boolean;
  readonly t: T;
}) {
  const { nameOf } = useRowNames(row === null ? [] : [row]);
  if (row === null) return null;
  const account = accounts.find((each) => each.id === row.accountId);
  const name = nameOf(row) ?? "…";
  const panel = (
    <SenderPanel
      key={rowKey(row)}
      row={row}
      name={name}
      type={type}
      decision={decisionOf(row)}
      gmailAccount={account?.provider === "google" ? account.displayName : undefined}
      onDecide={(decision) => onDecide(row, decision)}
      onClose={onClose}
      onLeft={onLeft}
      t={t}
    />
  );
  if (!inSheet) return panel;
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent aria-describedby={undefined}>
        <SheetTitle className="sr-only">{name}</SheetTitle>
        {panel}
      </SheetContent>
    </Sheet>
  );
}
