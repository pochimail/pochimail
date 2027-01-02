import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useState } from "react";
import { companyOf } from "#renderer/lib/company-of.ts";
import { PanelHead } from "#renderer/lib/panel-head.tsx";
import { EmailFoot } from "#renderer/lib/panel-parts.tsx";
import { ProtectedConfirm } from "#renderer/lib/protected-confirm.tsx";
import { useMoving } from "#renderer/lib/query/review-queries.ts";
import { SenderMailList } from "#renderer/lib/sender-mail-list.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import { useSectionControls } from "./section-controls.ts";
import { type Decision, possible, type SectionRow } from "./section-plan.ts";
import { SenderMore } from "./sender-more.tsx";
import { useRowNames } from "./sender-names.ts";
import { useSenderActions } from "./use-sender-actions.ts";
import { WeeklyChart } from "./weekly-chart.tsx";

const DECISIONS: readonly Decision[] = ["keep", "archive", "unsubscribe", "trash"];

/** One sender of a move, opened over its list. Key it by row: what it asked stays with that one. */
export function SenderPanel({
  row,
  backTo,
  onClose,
}: {
  readonly row: SectionRow;
  readonly backTo: string;
  readonly onClose: () => void;
}) {
  const t = useT();
  const [accepted, setAccepted] = useState(false);
  const [listing, setListing] = useState(false);
  const { type, decisionOf, decide, onLeft } = useSectionControls();
  const name = useRowNames([row]).nameOf(row) ?? "…";
  const decision = decisionOf(row);
  const { unkeep } = useSenderActions(type, onLeft);
  const busy = useMoving();
  const confirmed =
    row.confidence !== "protected" || accepted || (decision !== null && decision !== "keep");
  const offered = DECISIONS.filter((each) => possible(row, each) === each);
  const email = useOpenEmail()(row.accountId, row.messageId);
  const company = companyOf(row);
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
      <PanelHead back={{ label: backTo, onBack: onClose }}>{name}</PanelHead>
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
              onClick={() => decide(row, decision === each ? null : each)}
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
      <SenderMore row={row} />
      <EmailFoot
        onAll={company === undefined ? undefined : () => setListing(true)}
        onOpen={email}
      />
    </section>
  );
}
