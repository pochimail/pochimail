import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import { toast } from "@pochimail/ui/components/sonner";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ExternalLinkIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { type Decision, rowKey, type SectionRow } from "./section-plan.ts";
import { SenderMore } from "./sender-more.tsx";
import { useRowNames } from "./sender-names.ts";
import { WeeklyChart } from "./weekly-chart.tsx";

const DECISIONS: readonly Decision[] = ["keep", "archive", "unsubscribe", "trash"];

/**
 * The sender open beside the map or the list: its figures, its weekly chart, what the plan does with it, Open in Gmail,
 * and the quiet actions that act at once (move to another type, add to a topic).
 * A protected sender asks for an explicit confirm line before any decision (ADR 0012).
 */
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
  /** The Google account's address, when the sender can be searched in Gmail by its domain. */
  readonly gmailAccount: string | undefined;
  readonly onDecide: (decision: Decision | null) => void;
  readonly onClose: () => void;
  /** The sender's mail moved out of the section, or came back. */
  readonly onLeft: (row: SectionRow) => void;
  readonly t: T;
}) {
  // Read from the row as it is now, never fixed at mount: a sender that turns protected while open asks again.
  const [accepted, setAccepted] = useState(false);
  const confirmed = row.confidence !== "protected" || accepted || decision !== null;
  const offered = DECISIONS.filter((d) => d !== "unsubscribe" || (row.canUnsubscribe && !row.kept));
  const domain = row.domain;
  return (
    <section
      aria-label={name}
      ref={(panel) => panel?.scrollIntoView({ block: "nearest" })}
      className="flex min-w-0 scroll-mb-32 flex-col gap-3 self-start rounded-xl border bg-card p-4 shadow-sm @desktop:sticky @desktop:top-4"
    >
      <header className="flex items-start gap-2">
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
              .join(" · ")}
          </p>
        </div>
        <Button variant="ghost" size="icon" aria-label={t("section.panel.close")} onClick={onClose}>
          <XIcon aria-hidden="true" />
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
      {gmailAccount !== undefined && domain !== null && (
        <Button
          variant="link"
          className="self-start px-0"
          onClick={() =>
            void window.pochimail
              .openGmailSearch({ account: gmailAccount, domain })
              .catch(() => toast.error(t("section.panel.gmailFailed")))
          }
        >
          {t("section.panel.gmail")}
          <ExternalLinkIcon aria-hidden="true" />
        </Button>
      )}
      <SenderMore row={row} type={type} onLeft={onLeft} t={t} />
    </section>
  );
}

/** The panel of the sender the person opened, named and with its Google account for Open in Gmail; nothing when none is open. */
export function OpenedSender({
  row,
  accounts,
  type,
  decisionOf,
  onDecide,
  onClose,
  onLeft,
  t,
}: {
  readonly row: SectionRow | null;
  readonly accounts: readonly { id: string; provider: string; displayName: string }[];
  readonly type: EmailType;
  readonly decisionOf: (row: SectionRow) => Decision | null;
  readonly onDecide: (row: SectionRow, decision: Decision | null) => void;
  readonly onClose: () => void;
  /** The sender's mail moved out of the section, or came back. */
  readonly onLeft: (row: SectionRow) => void;
  readonly t: T;
}) {
  const { nameOf } = useRowNames(row === null ? [] : [row]);
  if (row === null) return null;
  const account = accounts.find((each) => each.id === row.accountId);
  return (
    <SenderPanel
      key={rowKey(row)}
      row={row}
      name={nameOf(row) ?? "…"}
      type={type}
      decision={decisionOf(row)}
      gmailAccount={account?.provider === "google" ? account.displayName : undefined}
      onDecide={(decision) => onDecide(row, decision)}
      onClose={onClose}
      onLeft={onLeft}
      t={t}
    />
  );
}
