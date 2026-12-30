import { CONNECTION_KINDS } from "@pochimail/mailbox/policies/connections";
import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { Icon } from "@pochimail/ui/components/icon";
import { LedgerCount, LedgerLabel, LedgerRow } from "@pochimail/ui/components/ledger-row";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { connectionsQuery } from "#renderer/lib/query/overview-queries.ts";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { ReadSlot } from "./read-slot.tsx";

export function ConnectionsLedger({ account }: { readonly account: string | undefined }) {
  const t = useT();
  const locale = useLocale();
  const client = useWorkerClient();
  const pages = useInfiniteQuery(connectionsQuery(client, "accounts", false, account));
  const found = pages.data?.pages[0];
  const none =
    found !== undefined &&
    found.closed === 0 &&
    CONNECTION_KINDS.every((kind) => found.counts[kind] === 0);
  return (
    <section aria-labelledby="connections-title" className="flex min-w-0 flex-col gap-2">
      <SectionTitle id="connections-title">{t("connections.title")}</SectionTitle>
      <ReadSlot
        ready={
          found &&
          (none ? (
            <EmptyState size="panel" object="key">
              <EmptyStateTitle>{t("connections.empty.title")}</EmptyStateTitle>
            </EmptyState>
          ) : (
            <ul className="m-0 flex flex-col p-0">
              {CONNECTION_KINDS.map((kind) => (
                <LedgerRow key={kind} className="relative rounded-sm hover:bg-accent">
                  <LedgerLabel>
                    <Link
                      to="/connections"
                      search={(prev) => ({
                        ...carryAccount(prev),
                        tab: kind === "accounts" ? undefined : kind,
                      })}
                      className={cn("font-normal", ROW_ACTION)}
                    >
                      {t(`connections.kind.${kind}`)}
                    </Link>
                  </LedgerLabel>
                  <LedgerCount>{found.counts[kind].toLocaleString(locale)}</LedgerCount>
                  <Icon name="chev" className="size-4 shrink-0 self-center text-muted-foreground" />
                </LedgerRow>
              ))}
            </ul>
          ))
        }
        failed={pages.isError}
        retry={() => void pages.refetch()}
      />
    </section>
  );
}
