import { Button } from "@pochimail/ui/components/button";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { useTypeCounts } from "../../lib/use-type-counts.ts";
import { MailboxLedger } from "./mailbox-ledger.tsx";
import { ledgerFigures, ledgerRows } from "./mailbox-view.ts";
import type { OverviewData } from "./overview-state.ts";
import { headlineCopy } from "./plan-copy.ts";
import { PlanList } from "./plan-list.tsx";
import { pochiState, type ReviewTarget, type Today } from "./plan-view.ts";
import { PochiVoice, PochiVoiceDetail, PochiVoiceTitle } from "./pochi-voice.tsx";
import { ReadSlot } from "./read-slot.tsx";
import { useMailboxQuery, useWeekQuery } from "./use-overview-queries.ts";
import { WeekLedger } from "./week-ledger.tsx";

/**
 * Pochi's sentence and her one action, then the plan (or This week on a quiet day) beside the Your mailbox ledger,
 * which keeps its column when there is neither; the two stack when the screen is narrow.
 */
export function OverviewContent({
  today,
  data,
  account,
  accountIds,
  loaded,
  scope,
}: {
  readonly today: Today;
  readonly data: OverviewData;
  /** The route's account; none means All accounts. */
  readonly account: string | undefined;
  readonly accountIds: readonly string[];
  readonly loaded: boolean;
  /** Whose numbers these are: the account, or how many. */
  readonly scope: string;
}) {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const mailbox = useMailboxQuery(account);
  const counts = useTypeCounts(accountIds, loaded);
  const quiet = today.line.kind === "quiet";
  const week = useWeekQuery(account, quiet);
  const copy = headlineCopy(today, t);
  const { action } = copy;
  const rows =
    mailbox.data === undefined || counts.data === undefined
      ? undefined
      : ledgerRows(mailbox.data, counts.data);
  const review = ({ category, review }: ReviewTarget) =>
    void navigate({
      to: "/type/$typeId",
      params: { typeId: category },
      search: { ...(account === undefined ? {} : { account }), review },
    });

  return (
    <>
      <PochiVoice state={pochiState(today.line)}>
        <PochiVoiceTitle>{copy.title}</PochiVoiceTitle>
        {copy.detail === undefined ? null : <PochiVoiceDetail>{copy.detail}</PochiVoiceDetail>}
        {action === undefined ? null : (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button onClick={() => review(action.target)}>{action.label}</Button>
            <p className="m-0 text-ui text-muted-foreground">{action.note}</p>
          </div>
        )}
      </PochiVoice>
      <div className="grid items-start gap-x-11 gap-y-10 @tablet:grid-cols-[minmax(0,1fr)_--spacing(90)]">
        {today.items.length > 0 && <PlanList items={today.items} t={t} onReview={review} />}
        {quiet && (
          <ReadSlot
            ready={week.data && <WeekLedger week={week.data} t={t} locale={locale} />}
            failed={week.isError}
            retry={() => void week.refetch()}
            t={t}
          />
        )}
        <div className="min-w-0 @tablet:col-start-2">
          <ReadSlot
            ready={
              rows && (
                <MailboxLedger
                  figures={ledgerFigures(data, rows)}
                  rows={rows}
                  scope={scope}
                  t={t}
                  locale={locale}
                />
              )
            }
            failed={mailbox.isError || counts.isError}
            retry={() => {
              void mailbox.refetch();
              void counts.refetch();
            }}
            t={t}
          />
        </div>
      </div>
    </>
  );
}
