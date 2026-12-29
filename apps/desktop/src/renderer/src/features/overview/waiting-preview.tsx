import { Button } from "@pochimail/ui/components/button";
import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { SectionHeader, SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { ReadSlot } from "./read-slot.tsx";
import { useWaitingSenders } from "./use-waiting-senders.ts";
import { SenderRow } from "./waiting-sheet.tsx";

const SHOWN = 3;

function NobodyWaiting({ t }: { readonly t: T }) {
  return (
    <EmptyState size="panel" object="tray">
      <EmptyStateTitle>{t("overview.wait.empty.title")}</EmptyStateTitle>
    </EmptyState>
  );
}

export function WaitingPreview({
  count,
  onSeeAll,
  t,
}: {
  readonly count: number;
  readonly onSeeAll: () => void;
  readonly t: T;
}) {
  const { list: accounts, accountIds } = useSelectedAccounts();
  const { pages, rows, asOf } = useWaitingSenders("waiting", accountIds, count > 0);
  return (
    <section aria-labelledby="wait-title" className="flex min-w-0 flex-col gap-2">
      <SectionHeader>
        <SectionTitle id="wait-title">{t("overview.wait.title")}</SectionTitle>
        {count > 0 && (
          <Button variant="link" size="sm" className="min-h-0 px-0" onClick={onSeeAll}>
            {t("overview.wait.all", { count })}
          </Button>
        )}
      </SectionHeader>
      {count === 0 ? (
        <NobodyWaiting t={t} />
      ) : (
        <ReadSlot
          ready={
            rows &&
            (asOf === undefined || rows.length === 0 ? (
              <NobodyWaiting t={t} />
            ) : (
              <ul className="m-0 flex list-none flex-col divide-y p-0">
                {rows.slice(0, SHOWN).map((row) => (
                  <SenderRow
                    key={`${row.accountId}|${row.senderKey}`}
                    row={row}
                    account={accounts.find((account) => account.id === row.accountId)}
                    showAccount={accountIds.length > 1}
                    now={Date.parse(asOf)}
                    t={t}
                  />
                ))}
              </ul>
            ))
          }
          failed={pages.isError}
          retry={() => void pages.refetch()}
          t={t}
        />
      )}
    </section>
  );
}
