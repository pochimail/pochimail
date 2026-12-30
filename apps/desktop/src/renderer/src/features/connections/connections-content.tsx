import type { ConnectionKind } from "@pochimail/mailbox/policies/connections";
import {
  EmptyState,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ComponentProps } from "react";
import { type Connection, ConnectionList } from "./connection-list.tsx";

type Counts = Readonly<Record<ConnectionKind, number>>;

function Loading() {
  return (
    <div
      aria-hidden
      className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3"
    >
      {["a", "b", "c", "d", "e", "f"].map((card) => (
        <Skeleton key={card} className="h-19 rounded-2xl" />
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

export function ConnectionsContent({
  kind,
  connections,
  counts,
  onOpen,
}: {
  readonly kind: ConnectionKind;
  readonly connections: readonly Connection[] | undefined;
  readonly counts: Counts | undefined;
  readonly onOpen: ComponentProps<typeof ConnectionList>["onOpen"];
}) {
  const t = useT();
  return (
    <>
      {connections === undefined && <Loading />}
      {counts?.[kind] === 0 && (
        <p role="status" className="m-0 py-6 text-center text-ui text-muted-foreground">
          {t(`connections.none.${kind}`)}
        </p>
      )}
      {connections !== undefined && (
        <ConnectionList kind={kind} connections={connections} onOpen={onOpen} />
      )}
    </>
  );
}
