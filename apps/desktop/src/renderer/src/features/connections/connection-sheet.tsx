import type { ConnectionMark } from "@pochimail/mailbox/policies/connections";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { longMonthLabel } from "#renderer/lib/month-label.ts";
import { openGmailSearch } from "#renderer/lib/open-gmail-search.ts";
import { Facts, PANEL_FOOT } from "#renderer/lib/panel-parts.tsx";
import { connectionHistoryQuery } from "#renderer/lib/query/overview-queries.ts";
import { useScanStatus } from "#renderer/lib/scan-status.tsx";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { UnsubscribeConfirm } from "#renderer/lib/unsubscribe-confirm.tsx";
import { useOpenEmail } from "#renderer/lib/use-open-email.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { CompanyDocuments } from "./company-documents.tsx";
import { CompanyNewsletters, useCompanyUnsubscribe } from "./company-unsubscribe.tsx";
import { LinkRow } from "./link-row.tsx";
import { StatusMenu } from "./status-menu.tsx";

const SHOWN = 20;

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
  const locale = useLocale();
  const client = useWorkerClient();
  const openEmail = useOpenEmail();
  const { list, selected, accountIds } = useSelectedAccounts();
  const [shown, setShown] = useState(SHOWN);
  const [added, setAdded] = useState((): number | undefined => undefined);
  const [asking, setAsking] = useState((): "asking" | "cancelled" | undefined => undefined);
  const newsletters = useCompanyUnsubscribe(domain, accountIds);
  const { offer } = newsletters;
  const history = useQuery(connectionHistoryQuery(client, domain, selected ?? undefined));
  const proofs = history.data?.proofs ?? [];
  const scan = useScanStatus(accountIds);
  // Counts would be short while mail is still being read.
  const summary = scan.known && !scan.active && !scan.paused ? history.data?.summary : undefined;
  // Gmail can only show the company's mail in an account that has some.
  const gmail = list.find(
    ({ id, provider }) => provider === "google" && proofs.some(({ accountId }) => accountId === id),
  )?.displayName;
  const named = name !== domain;
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent {...(!named && { "aria-describedby": undefined })}>
        <SheetHeader className="flex-col items-start gap-1">
          <SheetTitle className="m-0 max-w-full wrap-anywhere">{name}</SheetTitle>
          {named && (
            <SheetDescription className="m-0 max-w-full break-all">{domain}</SheetDescription>
          )}
        </SheetHeader>
        {history.isPending && <Skeleton aria-hidden className="h-36 shrink-0" />}
        {history.isError && (
          <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui">
            {t("connections.history.error")}
            <Button variant="secondary" size="sm" onClick={() => void history.refetch()}>
              {t("overview.retry")}
            </Button>
          </p>
        )}
        {/* Counts would be short while mail is still being read, and so would the move. */}
        {summary !== undefined && (
          <CompanyNewsletters
            state={newsletters}
            count={summary.unopenedNewsletters}
            confirming={asking === "asking"}
            focused={asking === "cancelled"}
            onAsk={() => setAsking("asking")}
          />
        )}
        <CompanyFacts
          summary={summary}
          status={
            <span className="-my-1.5 inline-block">
              <StatusMenu mark={mark} name={name} onMark={onMark} />
            </span>
          }
        />
        {proofs.length > 0 && (
          <section className="flex shrink-0 flex-col gap-1">
            <SectionTitle className="m-0">{t("connections.history.title")}</SectionTitle>
            <ol className="m-0 list-none divide-y border-y p-0">
              {proofs.slice(0, shown).map((proof, index) => (
                <LinkRow
                  key={`${proof.accountId} ${proof.messageId}`}
                  title={t(`connections.event.${proof.kind}`)}
                  line={longMonthLabel(proof.receivedAt, locale)}
                  onOpen={openEmail(proof.accountId, proof.messageId)}
                  focused={index === added}
                />
              ))}
            </ol>
          </section>
        )}
        {proofs.length > shown && (
          <Button
            variant="ghost"
            className="shrink-0 self-start"
            onClick={() => {
              setAdded(shown);
              setShown(shown + SHOWN);
            }}
          >
            {t("review.list.more")}
          </Button>
        )}
        <CompanyDocuments domain={domain} accountIds={accountIds} total={summary?.documents} />
        <div className={PANEL_FOOT}>
          {asking === "asking" && offer !== undefined ? (
            <UnsubscribeConfirm
              title={t("section.act.unsubscribe.title", {
                count: offer.emails,
                senders: offer.rows.length,
              })}
              action={t("section.act.unsubscribe", { count: offer.emails })}
              senders={offer.lists.length}
              moving
              ready={!newsletters.busy}
              onCancel={() => setAsking("cancelled")}
              onConfirm={() => {
                setAsking(undefined);
                newsletters.run(offer);
              }}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {gmail !== undefined && (
                <Button
                  variant="secondary"
                  onClick={() => openGmailSearch({ account: gmail, domain }, t)}
                >
                  {t("connections.gmail.all")}
                  <Icon name="ext" className="size-4" />
                </Button>
              )}
              <Button variant="ghost" className="ml-auto" onClick={onDismiss}>
                {t("connections.notMine")}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
