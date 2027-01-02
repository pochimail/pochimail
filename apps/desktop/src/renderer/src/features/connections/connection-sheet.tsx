import type { ConnectionMark } from "@pochimail/mailbox/policies/connections";
import { Button } from "@pochimail/ui/components/button";
import {
  Sheet,
  SheetContent,
  SheetCornerClose,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { takeFocus } from "#renderer/lib/link-row.tsx";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { AllEmailsButton, Facts, PANEL_FOOT } from "#renderer/lib/panel-parts.tsx";
import { connectionHistoryQuery } from "#renderer/lib/query/overview-queries.ts";
import { RetryButton, RetryLine } from "#renderer/lib/retry-line.tsx";
import { useScanStatus } from "#renderer/lib/scan-status.tsx";
import { EmailsMoveToo, UnsubscribeConfirm } from "#renderer/lib/unsubscribe-confirm.tsx";
import { useCompanyMail } from "#renderer/lib/use-company-mail.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { CompanyDocuments } from "./company-documents.tsx";
import { CompanyHistory } from "./company-history.tsx";
import {
  CompanyNewsletters,
  unsubscribeLabel,
  unsubscribeTitle,
  useCompanyUnsubscribe,
} from "./company-unsubscribe.tsx";
import { StatusMenu } from "./status-menu.tsx";

function CompanyFacts({
  summary,
  status,
}: {
  readonly summary: OutputOf<"connections.history">["summary"] | undefined;
  readonly status: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const rows: (readonly [string, ReactNode])[] = [];
  if (summary !== undefined) {
    rows.push([t("connections.fact.emails"), summary.emails.toLocaleString(locale)]);
    rows.push([t("connections.fact.opened"), summary.opened.toLocaleString(locale)]);
    if (summary.lastReceivedAt !== null)
      rows.push([t("connections.fact.last"), longMonthLabel(summary.lastReceivedAt, locale)]);
  }
  rows.push([t("connections.fact.status"), status]);
  return <Facts rows={rows} />;
}

export function ConnectionSheet({
  domain,
  name,
  mark,
  onClose,
  onDismiss,
  onMark,
}: {
  readonly domain: string;
  readonly name: string;
  readonly mark: ConnectionMark | null;
  readonly onClose: () => void;
  readonly onDismiss: () => void;
  readonly onMark: (mark: ConnectionMark | null) => void;
}) {
  const t = useT();
  const client = useWorkerClient();
  const { selected, accountIds } = useSelectedAccounts();
  const [asking, setAsking] = useState((): "asking" | "cancelled" | undefined => undefined);
  const newsletters = useCompanyUnsubscribe(domain, accountIds);
  const { offer, outcome } = newsletters;
  const mail = useCompanyMail(domain, accountIds, name);
  const history = useQuery(connectionHistoryQuery(client, domain, selected ?? undefined));
  const scan = useScanStatus(accountIds);
  // Counts would be short while mail is still being read.
  const summary = scan.known && !scan.active && !scan.paused ? history.data?.summary : undefined;
  const named = name !== domain;
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent {...((!named || mail.list !== null) && { "aria-describedby": undefined })}>
        {mail.list}
        {/* Kept while the list covers it, so going back finds the panel as it was. */}
        <div hidden={mail.list !== null} className="contents [&[hidden]]:hidden">
          <SheetHeader className="flex-col items-start gap-1">
            <SheetTitle className="m-0 max-w-full wrap-anywhere">{name}</SheetTitle>
            {named && (
              <SheetDescription className="m-0 max-w-full break-all">{domain}</SheetDescription>
            )}
          </SheetHeader>
          {history.isPending && <Skeleton aria-hidden className="h-36 shrink-0" />}
          {history.isError && (
            <RetryLine>
              {t("connections.history.error")}
              <RetryButton onClick={() => void history.refetch()} />
            </RetryLine>
          )}
          {/* Counts would be short while mail is still being read, and so would the move. */}
          {summary !== undefined && (
            <CompanyNewsletters
              running={newsletters.running}
              outcome={outcome}
              undone={newsletters.undone}
              onUndo={newsletters.undo}
              found={offer?.found ?? summary.unopenedNewsletters}
            >
              {offer !== undefined && asking !== "asking" && (
                <Button
                  ref={asking === "cancelled" ? takeFocus : undefined}
                  disabled={newsletters.busy}
                  onClick={() => setAsking("asking")}
                >
                  {unsubscribeLabel(offer, t)}
                </Button>
              )}
            </CompanyNewsletters>
          )}
          <CompanyFacts
            summary={summary}
            status={
              <span className="-my-1.5 inline-block">
                <StatusMenu mark={mark} name={name} onMark={onMark} />
              </span>
            }
          />
          <CompanyHistory proofs={history.data?.proofs ?? []} />
          <CompanyDocuments domain={domain} accountIds={accountIds} total={summary?.documents} />
          <div className={PANEL_FOOT}>
            {asking === "asking" && offer !== undefined ? (
              <UnsubscribeConfirm
                title={unsubscribeTitle(offer, t)}
                action={unsubscribeLabel(offer, t)}
                senders={offer.lists.length}
                ready={!newsletters.busy}
                onCancel={() => setAsking("cancelled")}
                onConfirm={() => {
                  setAsking(undefined);
                  newsletters.run(offer);
                }}
              >
                <EmailsMoveToo />
              </UnsubscribeConfirm>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <AllEmailsButton onClick={mail.showAll} />
                <Button variant="ghost" className="ml-auto" onClick={onDismiss}>
                  {t("connections.notMine")}
                </Button>
              </div>
            )}
          </div>
          <SheetCornerClose />
        </div>
      </SheetContent>
    </Sheet>
  );
}
