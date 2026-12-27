import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Icon } from "@pochimail/ui/components/icon";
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
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { useId } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import type { AttentionFilter } from "./plan-view.ts";
import { ReadSlot } from "./read-slot.tsx";
import { useWaitingSenders } from "./use-waiting-senders.ts";
import { type AgeGroup, ageOf, type WaitingSender } from "./waiting-pages.ts";

type Account = { readonly id: string; readonly provider: string; readonly displayName: string };

const GROUPS: readonly AgeGroup[] = ["older", "week", "today"];

export function SenderRow({
  row,
  account,
  showAccount,
  now,
  t,
}: {
  readonly row: WaitingSender;
  readonly account: Account | undefined;
  readonly showAccount: boolean;
  readonly now: number;
  readonly t: T;
}) {
  const age = ageOf(row.firstAt, now);
  const name = row.domain ?? t("waiting.noDomain");
  const domain = row.domain;
  const gmail = account?.provider === "google" ? account.displayName : undefined;
  const countId = useId();
  const ageId = useId();
  const open =
    gmail === undefined || domain === null || !row.senderKey.startsWith("d:")
      ? undefined
      : () =>
          void window.pochimail.openGmailSearch({ account: gmail, domain }).catch((error) => {
            logFailure("gmail.open", error);
            toast.error(t("section.panel.gmailFailed"));
          });
  const title = <span className="block truncate font-semibold">{name}</span>;
  return (
    <li
      className={cn(
        "relative -mx-2 flex min-h-12 items-center gap-3 px-2 py-2",
        open !== undefined && "hover:bg-accent",
      )}
    >
      <Monogram issuer={name} />
      <div className="flex min-w-0 flex-1 flex-col text-ui">
        {open === undefined ? (
          title
        ) : (
          <button
            type="button"
            aria-label={t("waiting.open", { domain: name })}
            aria-describedby={`${countId} ${ageId}`}
            onClick={open}
            className={cn("min-w-0 text-left", ROW_ACTION)}
          >
            {title}
          </button>
        )}
        <span id={countId} className="truncate text-muted-foreground">
          {showAccount && account !== undefined && `${account.displayName}${t("list.separator")}`}
          {t("review.row.emails", { count: row.emails })}
        </span>
      </div>
      <span id={ageId} className="shrink-0 text-ui text-muted-foreground tabular-nums">
        {t(age.unit === "days" ? "waiting.age.days" : "waiting.age.hours", { count: age.count })}
      </span>
      {open === undefined ? (
        <span aria-hidden="true" className="size-4 shrink-0" />
      ) : (
        <Icon name="ext" className="size-4 text-ink-2" />
      )}
    </li>
  );
}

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
          className="m-0 border-b pb-1 text-overline text-muted-foreground"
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

export function WaitingSheet({
  filter,
  description,
  onClose,
}: {
  readonly filter: AttentionFilter | null;
  readonly description: string | undefined;
  readonly onClose: () => void;
}) {
  const t = useT();
  const { list: accounts, accountIds } = useSelectedAccounts();
  const shown = filter ?? "waiting";
  const { pages, rows, asOf } = useWaitingSenders(shown, accountIds, filter !== null);
  return (
    <Sheet open={filter !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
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
              <EmptyState object="tray" title={t("waiting.empty.title")} />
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
