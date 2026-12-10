import type { EmailType } from "@pochimail/classification/model/email-type";
import { Button } from "@pochimail/ui/components/button";
import { CountUp } from "@pochimail/ui/components/count-up";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { TYPE_LABELS } from "#renderer/lib/type-labels.ts";
import { useTypeCounts } from "#renderer/lib/use-type-counts.ts";
import { busiestType, type NewSince } from "#renderer/lib/whats-new.ts";
import { useWhatsNew } from "#renderer/lib/whats-new-context.tsx";
import { MailboxLedger } from "./mailbox-ledger.tsx";
import { ledgerFigures, ledgerRows } from "./mailbox-view.ts";
import { NewLedger } from "./new-ledger.tsx";
import type { OverviewData } from "./overview-state.ts";
import { headlineCopy, readingTitle, rowCopy } from "./plan-copy.ts";
import { PlanList } from "./plan-list.tsx";
import {
  type AttentionFilter,
  type PlanItem,
  planItems,
  pochiState,
  type Today,
} from "./plan-view.ts";
import { PochiVoice, PochiVoiceDetail, PochiVoiceTitle } from "./pochi-voice.tsx";
import { ReadSlot } from "./read-slot.tsx";
import { useMailboxQuery, useWeekQuery } from "./use-overview-queries.ts";
import { WaitingSheet } from "./waiting-sheet.tsx";
import { WeekLedger } from "./week-ledger.tsx";

/** After a check that brought mail not looked at yet: how much, how much is from people, and the section with the most. */
function NewVoice({
  news,
  onSee,
}: {
  readonly news: NewSince;
  readonly onSee: (type: EmailType) => void;
}) {
  const t = useT();
  const next = busiestType(news);
  const people = news.types.personal ?? 0;
  return (
    <PochiVoice state="celebrate">
      <PochiVoiceTitle>{t("new.title", { count: news.total })}</PochiVoiceTitle>
      {people > 0 && <PochiVoiceDetail>{t("new.people", { count: people })}</PochiVoiceDetail>}
      {next !== undefined && (
        <div className="mt-3">
          <Button onClick={() => onSee(next)}>
            {t("new.see", { count: news.types[next] ?? 0, section: t(TYPE_LABELS[next]) })}
          </Button>
        </div>
      )}
    </PochiVoice>
  );
}

/** Pochi's sentence for today and her one action, with the words beside it. While a scan reads, its count rolls up. */
function TodayVoice({
  today,
  onOpen,
}: {
  readonly today: Today;
  readonly onOpen: (item: PlanItem) => void;
}) {
  const t = useT();
  const copy = headlineCopy(today, t);
  const { action } = copy;
  const { line } = today;
  return (
    <PochiVoice state={pochiState(line)}>
      <PochiVoiceTitle>
        {line.kind === "reading" ? (
          <CountUp value={line.read} format={(read) => readingTitle(read, line.found, t)} />
        ) : (
          copy.title
        )}
      </PochiVoiceTitle>
      {copy.detail === undefined ? null : <PochiVoiceDetail>{copy.detail}</PochiVoiceDetail>}
      {action === undefined ? null : (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button size="sm" onClick={() => onOpen(action.target)}>
            {action.label}
          </Button>
          <p className="m-0 text-ui text-muted-foreground">{action.note}</p>
        </div>
      )}
    </PochiVoice>
  );
}

/**
 * Pochi's sentence and her one action, then the plan (or This week on a quiet day) beside the Your mailbox ledger,
 * which keeps its column when there is neither; the two stack when the screen is narrow. After a check that brought
 * something new, Pochi says so and New since your last check takes the plan's place.
 */
export function OverviewContent({
  today,
  data,
  account,
  accountIds,
  loaded,
  unsorted,
  scope,
}: {
  readonly today: Today;
  readonly data: OverviewData;
  /** The route's account; none means All accounts. */
  readonly account: string | undefined;
  readonly accountIds: readonly string[];
  readonly loaded: boolean;
  /** Emails with no type yet: the sidebar's count. */
  readonly unsorted: number;
  /** Whose numbers these are: the account, or how many. */
  readonly scope: string;
}) {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const mailbox = useMailboxQuery(account);
  const counts = useTypeCounts(accountIds, loaded);
  const { news } = useWhatsNew();
  const quiet = news === null && today.line.kind === "quiet";
  const week = useWeekQuery(account, quiet);
  const rows =
    mailbox.data === undefined || counts.data === undefined
      ? undefined
      : ledgerRows(mailbox.data, counts.data);
  const accountSearch = account === undefined ? {} : { account };
  const see = (type: EmailType) =>
    void navigate({ to: "/type/$typeId", params: { typeId: type }, search: accountSearch });
  const [sheet, setSheet] = useState<AttentionFilter | null>(null);
  const open = (item: PlanItem) => (item.kind === "attention" ? setSheet(item.id) : see(item.id));
  const sheetItem = planItems(data).find((item) => item.id === sheet);

  return (
    <>
      {news === null ? (
        <TodayVoice today={today} onOpen={open} />
      ) : (
        <NewVoice news={news} onSee={see} />
      )}
      <div className="grid items-start gap-x-11 gap-y-10 @tablet:grid-cols-[minmax(0,1fr)_--spacing(90)]">
        {news !== null && counts.data !== undefined && (
          <NewLedger news={news} counts={counts.data} unsorted={unsorted} t={t} locale={locale} />
        )}
        {news === null && today.items.length > 0 && (
          <PlanList items={today.items} t={t} onOpen={open} />
        )}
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
      <WaitingSheet
        filter={sheet}
        description={sheetItem && rowCopy(sheetItem, t).sentence}
        onClose={() => setSheet(null)}
      />
    </>
  );
}
