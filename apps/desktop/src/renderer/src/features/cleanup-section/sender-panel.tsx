import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { EmailFoot } from "#renderer/lib/panel-parts.tsx";
import { ProtectedConfirm } from "#renderer/lib/protected-confirm.tsx";
import { useMoving } from "#renderer/lib/query/review-queries.ts";
import { SenderMailList } from "#renderer/lib/sender-mail-list.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import { type Decision, possible, rowKey, type SectionRow } from "./section-plan.ts";
import { SenderMore } from "./sender-more.tsx";
import { useRowNames } from "./sender-names.ts";
import { useSenderActions } from "./use-sender-actions.ts";
import { WeeklyChart } from "./weekly-chart.tsx";

const DECISIONS: readonly Decision[] = ["keep", "archive", "unsubscribe", "trash"];

function SenderPanel({
  row,
  name,
  type,
  decision,
  onDecide,
  backTo,
  onClose,
  onLeft,
}: {
  readonly row: SectionRow;
  readonly name: string;
  readonly backTo: string;
  readonly type: EmailType;
  readonly decision: Decision | null;
  readonly onDecide: (decision: Decision | null) => void;
  readonly onClose: () => void;
  readonly onLeft: (row: SectionRow) => void;
}) {
  const t = useT();
  const [accepted, setAccepted] = useState(false);
  const [listing, setListing] = useState(false);
  const { unkeep } = useSenderActions(type, onLeft);
  const busy = useMoving();
  const confirmed =
    row.confidence !== "protected" || accepted || (decision !== null && decision !== "keep");
  const offered = DECISIONS.filter((each) => possible(row, each) === each);
  const email = useOpenEmail()(row.accountId, row.messageId);
  // A person at a free mail host is no company, so has no list.
  const company = row.senderKey.startsWith("d:") ? (row.domain ?? undefined) : undefined;
  if (listing && company !== undefined)
    return (
      <SenderMailList
        domain={company}
        accountIds={[row.accountId]}
        backTo={name}
        onBack={() => setListing(false)}
      />
    );
  return (
    <section aria-label={name} className="flex min-w-0 flex-1 flex-col gap-3">
      <PanelHead title={name} back={{ label: backTo, onBack: onClose }} />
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
      <WeeklyChart row={row} type={type} />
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
        <ProtectedConfirm count={row.emails} onPick={() => setAccepted(true)} className="gap-2" />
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
      <SenderMore row={row} type={type} onLeft={onLeft} />
      <EmailFoot
        onAll={company === undefined ? undefined : () => setListing(true)}
        onOpen={email}
      />
    </section>
  );
}

export function OpenedSender({
  backTo,
  row,
  type,
  decisionOf,
  onDecide,
  onClose,
  onLeft,
}: {
  readonly backTo: string;
  readonly row: SectionRow;
  readonly type: EmailType;
  readonly decisionOf: (row: SectionRow) => Decision | null;
  readonly onDecide: (row: SectionRow, decision: Decision | null) => void;
  readonly onClose: () => void;
  readonly onLeft: (row: SectionRow) => void;
}) {
  const { nameOf } = useRowNames([row]);
  return (
    <SenderPanel
      key={rowKey(row)}
      row={row}
      name={nameOf(row) ?? "…"}
      backTo={backTo}
      type={type}
      decision={decisionOf(row)}
      onDecide={(decision) => onDecide(row, decision)}
      onClose={onClose}
      onLeft={onLeft}
    />
  );
}
