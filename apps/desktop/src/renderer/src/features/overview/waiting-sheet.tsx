import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Monogram } from "@pochimail/ui/components/monogram";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { toast } from "@pochimail/ui/components/sonner";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ExternalLinkIcon } from "lucide-react";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import type { AttentionFilter } from "./plan-view.ts";
import { ReadSlot } from "./read-slot.tsx";
import { useWaitingSenders } from "./use-waiting-senders.ts";
import { type AgeGroup, ageOf, type WaitingSender } from "./waiting-pages.ts";

type Account = { readonly id: string; readonly provider: string; readonly displayName: string };

const GROUPS: readonly AgeGroup[] = ["older", "week", "today"];

/** One sender: its domain, account and emails, how long it has waited, and Open in Gmail for a Google account. */
function SenderRow({
  row,
  account,
  showAccount,
  now,
  t,
}: {
  readonly row: WaitingSender;
  readonly account: Account | undefined;
  /** Several accounts are listed, so each row names its own. */
  readonly showAccount: boolean;
  readonly now: number;
  readonly t: T;
}) {
  const age = ageOf(row.firstAt, now);
  const name = row.domain ?? t("waiting.noDomain");
  const domain = row.domain;
  const gmail = account?.provider === "google" ? account.displayName : undefined;
  return (
    <li className="flex min-h-12 items-center gap-3 py-2">
      <Monogram issuer={name} />
      <p className="m-0 min-w-0 flex-1 truncate text-ui">
        <span className="font-semibold">{name}</span>
        {showAccount && account !== undefined && (
          <span className="text-muted-foreground"> · {account.displayName}</span>
        )}
        <span className="text-muted-foreground">
          {" "}
          · {t("review.row.emails", { count: row.emails })}
        </span>
      </p>
      <span className="shrink-0 text-ui text-muted-foreground tabular-nums">
        {t(age.unit === "days" ? "waiting.age.days" : "waiting.age.hours", { count: age.count })}
      </span>
      {gmail !== undefined && domain !== null ? (
        <Button
          variant="secondary"
          size="icon"
          aria-label={t("waiting.open", { domain })}
          onClick={() =>
            void window.pochimail
              .openGmailSearch({ account: gmail, domain })
              .catch(() => toast.error(t("section.panel.gmailFailed")))
          }
        >
          <ExternalLinkIcon aria-hidden="true" />
        </Button>
      ) : (
        <span aria-hidden="true" className="size-8 shrink-0" />
      )}
    </li>
  );
}

/** The senders grouped by how long they have waited, oldest group first. */
function SenderGroups({
  rows,
  accounts,
  showAccount,
  now,
  t,
}: {
  readonly rows: readonly WaitingSender[];
  readonly accounts: readonly Account[];
  readonly showAccount: boolean;
  /** The worker's clock, so ages agree with the Overview. */
  readonly now: number;
  readonly t: T;
}) {
  return GROUPS.map((group) => {
    const inGroup = rows.filter((row) => ageOf(row.firstAt, now).group === group);
    if (inGroup.length === 0) return null;
    return (
      <section key={group} aria-labelledby={`waiting-${group}`} className="flex flex-col">
        <h3
          id={`waiting-${group}`}
          className="m-0 border-b pb-1 text-overline text-muted-foreground uppercase"
        >
          {t(`waiting.group.${group}`)}
        </h3>
        <ul className="m-0 flex list-none flex-col divide-y p-0">
          {inGroup.map((row) => (
            <SenderRow
              key={`${row.accountId}|${row.senderKey}`}
              row={row}
              account={accounts.find((account) => account.id === row.accountId)}
              showAccount={showAccount}
              now={now}
              t={t}
            />
          ))}
        </ul>
      </section>
    );
  });
}

/**
 * Who an attention row counts, across the selected accounts, oldest first: domain, account, emails and age only
 * (ADR 0014). A Google sender opens its emails in Gmail by search; others are listed without the button.
 */
export function WaitingSheet({
  filter,
  description,
  onClose,
}: {
  /** The open row's filter; null while the sheet is closed. */
  readonly filter: AttentionFilter | null;
  /** The row's own sentence, so the sheet says the Overview's number. */
  readonly description: string | undefined;
  readonly onClose: () => void;
}) {
  const t = useT();
  const { list: accounts, accountIds } = useSelectedAccounts();
  const shown = filter ?? "waiting";
  const { pages, rows, asOf } = useWaitingSenders(shown, accountIds, filter !== null);
  return (
    <Sheet open={filter !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="@min-phone:max-w-xl">
        <SheetHeader>
          <SheetTitle>{t(`waiting.title.${shown}`)}</SheetTitle>
          <SheetDescription>{description ?? t("waiting.note")}</SheetDescription>
          {description !== undefined && (
            <p className="m-0 text-caption text-muted-foreground">{t("waiting.note")}</p>
          )}
        </SheetHeader>
        <ReadSlot
          ready={
            rows &&
            (asOf === undefined || rows.length === 0 ? (
              <EmptyState title={t("waiting.empty.title")} description={t("waiting.empty.body")} />
            ) : (
              <div className="flex min-w-0 flex-col gap-4">
                <SenderGroups
                  rows={rows}
                  accounts={accounts}
                  showAccount={accountIds.length > 1}
                  now={Date.parse(asOf)}
                  t={t}
                />
                {pages.hasNextPage && (
                  <Button
                    variant="secondary"
                    className="self-start"
                    disabled={pages.isFetchingNextPage}
                    onClick={() => void pages.fetchNextPage()}
                  >
                    {t("review.list.more")}
                  </Button>
                )}
              </div>
            ))
          }
          failed={pages.isError}
          retry={() => void pages.refetch()}
          t={t}
        />
      </SheetContent>
    </Sheet>
  );
}
