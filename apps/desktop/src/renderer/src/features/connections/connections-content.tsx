import type { ConnectionKind } from "@pochimail/mailbox/policies/connections";
import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";
import { LoadMore } from "#renderer/lib/load-more.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { type CompanyCounts, type Connection, ConnectionList } from "./connection-list.tsx";
import { type ConnectionsSearch, ListFilters, type MarkFilter } from "./list-filters.tsx";

function Loading() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      {["a", "b", "c", "d", "e", "f"].map((row) => (
        <Skeleton key={row} className="h-14" />
      ))}
    </div>
  );
}

export function ConnectionsEmpty() {
  const t = useT();
  return (
    <EmptyState object="key">
      <EmptyStateTitle>{t("connections.empty.title")}</EmptyStateTitle>
      <EmptyStateDescription>{t("connections.empty.detail")}</EmptyStateDescription>
    </EmptyState>
  );
}

type Page = OutputOf<"connections.list"> & { readonly kind: ConnectionKind };

export function ConnectionsContent({
  pages,
  kind,
  closed,
  mark,
  find,
  companies,
  opened,
  onOpen,
  onShow,
}: {
  readonly pages: UseInfiniteQueryResult<InfiniteData<Page>>;
  readonly kind: ConnectionKind;
  readonly closed: boolean;
  readonly mark: MarkFilter | undefined;
  readonly find: string;
  readonly companies: readonly CompanyCounts[];
  readonly opened: string | undefined;
  readonly onOpen: (connection: Connection, name: string) => void;
  readonly onShow: (search: ConnectionsSearch) => void;
}) {
  const t = useT();
  const first = pages.data?.pages[0];
  // While another tab loads, the data still holds the previous one.
  const current = first?.kind === kind ? first : undefined;
  const connections = current && pages.data?.pages.flatMap((page) => page.connections);
  const narrowed = find.trim() !== "" || (mark !== undefined && (current?.marked[mark] ?? 0) > 0);
  const unmatched =
    narrowed && !pages.isPlaceholderData && connections?.length === 0 && current?.closed === 0;
  return (
    <>
      {(first?.counts[kind] ?? 0) > 0 && (
        <ListFilters
          key={kind}
          marked={current?.marked}
          mark={mark}
          search={find}
          onMark={(chosen) => onShow({ mark: chosen })}
          onSearch={(typed) => onShow({ find: typed || undefined })}
        />
      )}
      {connections === undefined && <Loading />}
      {first?.counts[kind] === 0 && (
        <p role="status" className="m-0 py-6 text-center text-ui text-muted-foreground">
          {t(`connections.none.${kind}`)}
        </p>
      )}
      {unmatched && (
        <p role="status" className="m-0 py-6 text-center text-ui text-muted-foreground">
          {t("connections.find.none")}
        </p>
      )}
      {connections !== undefined && (
        <ConnectionList
          kind={kind}
          connections={connections}
          companies={companies}
          opened={opened}
          onOpen={onOpen}
        />
      )}
      <LoadMore pages={pages} variant="ghost">
        {t("review.list.more")}
      </LoadMore>
      {first !== undefined && first.closed > 0 && (
        <Button
          variant="ghost"
          className="self-start"
          onClick={() => onShow({ closed: closed ? undefined : true })}
        >
          {closed
            ? t("connections.closed.hide")
            : t("connections.closed.show", { count: first.closed })}
        </Button>
      )}
    </>
  );
}
