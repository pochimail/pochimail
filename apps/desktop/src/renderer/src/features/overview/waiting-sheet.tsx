import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { Icon } from "@pochimail/ui/components/icon";
import {
  Sheet,
  SheetContent,
  SheetCornerClose,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { useEffect, useId, useRef } from "react";
import { LoadMore } from "#renderer/lib/load-more.tsx";
import { AccountAddress } from "#renderer/lib/provider-icon.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import type { AttentionFilter } from "./plan-view.ts";
import { ReadFailed } from "./read-failed.tsx";
import { useWaitingSenders } from "./use-waiting-senders.ts";
import {
  type AgeGroup,
  ageOf,
  type OpenedSender,
  senderId,
  type WaitingSender,
} from "./waiting-pages.ts";
import { WaitingPerson } from "./waiting-person.tsx";

type Account = { readonly id: string; readonly provider: string; readonly displayName: string };

const GROUPS: readonly AgeGroup[] = ["older", "week", "today"];

export function SenderRow({
  row,
  account,
  showAccount,
  now,
  onOpen,
}: {
  readonly row: WaitingSender;
  readonly account: Account | undefined;
  readonly showAccount: boolean;
  readonly now: number;
  readonly onOpen: () => void;
}) {
  const t = useT();
  const age = ageOf(row.firstAt, now);
  const name = row.domain ?? t("waiting.noDomain");
  const ageId = useId();
  return (
    <li className="relative -mx-2 flex min-h-12 items-center gap-3 px-2 py-2 hover:bg-accent">
      <div className="flex min-w-0 flex-1 flex-col text-ui">
        <button
          type="button"
          data-sender={senderId(row)}
          aria-label={t("waiting.open", { domain: name })}
          aria-describedby={ageId}
          onClick={onOpen}
          className={cn("min-w-0 text-left", ROW_ACTION)}
        >
          <span className="block truncate font-semibold">{name}</span>
        </button>
        {showAccount && account !== undefined && (
          <span className="text-muted-foreground">
            <AccountAddress provider={account.provider}>{account.displayName}</AccountAddress>
          </span>
        )}
      </div>
      <span id={ageId} className="shrink-0 text-ui text-muted-foreground tabular-nums">
        {t(age.unit === "days" ? "waiting.age.days" : "waiting.age.hours", { count: age.count })}
      </span>
      <Icon name="chev" className="size-4 text-ink-2" />
    </li>
  );
}

function SenderGroups({
  rows,
  accounts,
  showAccount,
  now,
  onOpen,
}: {
  readonly rows: readonly WaitingSender[];
  readonly accounts: readonly Account[];
  readonly showAccount: boolean;
  readonly now: number;
  readonly onOpen: (opened: OpenedSender) => void;
}) {
  const t = useT();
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
              key={senderId(row)}
              row={row}
              account={accounts.find((account) => account.id === row.accountId)}
              showAccount={showAccount}
              now={now}
              onOpen={() => onOpen({ row, now })}
            />
          ))}
        </ul>
      </section>
    );
  });
}

function useFocusBack(person: OpenedSender | null, filter: AttentionFilter | null) {
  const list = useRef<HTMLDivElement>(null);
  const left = useRef("");
  const opened = person === null ? null : senderId(person.row);
  useEffect(() => {
    if (opened !== null || filter === null) {
      left.current = opened ?? "";
      return;
    }
    const rows = list.current?.querySelectorAll<HTMLElement>("[data-sender]") ?? [];
    for (const row of rows) if (row.dataset.sender === left.current) row.focus();
    left.current = "";
  }, [opened, filter]);
  return list;
}

export function WaitingSheet({
  filter,
  person,
  description,
  onPerson,
  onClose,
}: {
  readonly filter: AttentionFilter | null;
  readonly person: OpenedSender | null;
  readonly description: string | undefined;
  readonly onPerson: (person: OpenedSender | null) => void;
  readonly onClose: () => void;
}) {
  const t = useT();
  const { list: accounts, accountIds } = useSelectedAccounts();
  const shown = filter ?? "waiting";
  const { pages, rows, asOf } = useWaitingSenders(shown, accountIds, filter !== null);
  const list = useFocusBack(person, filter);
  const current =
    person && (rows?.find((row) => senderId(row) === senderId(person.row)) ?? person.row);
  return (
    <Sheet open={filter !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent {...(person !== null && { "aria-describedby": undefined })}>
        {person !== null && current !== null ? (
          <WaitingPerson
            filter={shown}
            row={current}
            now={person.now}
            account={accounts.find((account) => account.id === current.accountId)}
            counted={rows !== undefined && !pages.hasNextPage}
            onBack={() => onPerson(null)}
          />
        ) : (
          <SheetHeader>
            <SheetTitle>{t(`waiting.title.${shown}`)}</SheetTitle>
            <SheetDescription>{description ?? t("waiting.note")}</SheetDescription>
            {description !== undefined && (
              <p className="m-0 text-caption text-muted-foreground">{t("waiting.note")}</p>
            )}
          </SheetHeader>
        )}
        <div ref={list} hidden={person !== null} className="contents [&[hidden]]:hidden">
          {(rows &&
            (asOf === undefined || rows.length === 0 ? (
              <EmptyState object="tray">
                <EmptyStateTitle>{t("waiting.empty.title")}</EmptyStateTitle>
              </EmptyState>
            ) : (
              <div className="flex min-w-0 flex-col gap-4">
                <SenderGroups
                  rows={rows}
                  accounts={accounts}
                  showAccount={accountIds.length > 1}
                  now={Date.parse(asOf)}
                  onOpen={onPerson}
                />
                <LoadMore pages={pages} variant="secondary">
                  {t("review.list.more")}
                </LoadMore>
              </div>
            ))) ??
            (pages.isError && <ReadFailed onRetry={() => void pages.refetch()} />)}
        </div>
        {person === null && <SheetCornerClose />}
      </SheetContent>
    </Sheet>
  );
}
