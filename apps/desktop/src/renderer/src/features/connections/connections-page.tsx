import type { ConnectionKind } from "@pochimail/mailbox/policies/connections";
import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadSay, MastheadTitle } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { TabsContent } from "@pochimail/ui/components/tabs";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import type { Reading } from "#renderer/lib/moves.ts";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { connectionsQuery } from "#renderer/lib/query/overview-queries.ts";
import { type PochiWords, readingWords } from "#renderer/lib/reading-copy.ts";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { ConnectionKinds } from "./connection-kinds.tsx";
import type { Connection } from "./connection-list.tsx";
import { ConnectionSheet } from "./connection-sheet.tsx";
import { ConnectionsContent, ConnectionsEmpty } from "./connections-content.tsx";
import { useConnectionChoices } from "./use-connection-choices.ts";

type Counts = Readonly<Record<ConnectionKind, number>>;

function wordsOf(
  kind: ConnectionKind,
  counts: Counts | undefined,
  reading: Reading | null,
  t: T,
): PochiWords | undefined {
  if (reading?.state === "reading") return { pose: "thinking", title: t("connections.reading") };
  if (reading !== null) return readingWords(reading, t);
  if (counts === undefined) return { pose: "thinking", title: t("connections.loading") };
  return counts[kind] === 0 ? undefined : { pose: "idle", title: t(`connections.say.${kind}`) };
}

const isEmpty = ({ counts, closed }: { readonly counts: Counts; readonly closed: number }) =>
  closed === 0 && Object.values(counts).every((count) => count === 0);

function useDetail(listed: readonly Connection[] | undefined) {
  const [opened, setOpened] = useState<{ connection: Connection; name: string } | null>(null);
  const current = listed?.find(({ domain }) => domain === opened?.connection.domain);
  return {
    shown: opened === null ? null : { ...opened, connection: current ?? opened.connection },
    open: (connection: Connection, name: string) => setOpened({ connection, name }),
    close: () => setOpened(null),
  };
}

function ConnectionsMasthead({ words }: { readonly words: PochiWords | undefined }) {
  const t = useT();
  return (
    <Masthead u="linked">
      <MastheadTitle>{t("connections.title")}</MastheadTitle>
      {words !== undefined && (
        <div role="status" aria-live="polite">
          <MastheadSay size="sm" pochi={<PochiPresence state={words.pose} size="sm" />}>
            {words.title}
          </MastheadSay>
        </div>
      )}
    </Masthead>
  );
}

export function ConnectionsPage({
  kind,
  closed,
}: {
  readonly kind: ConnectionKind;
  readonly closed: boolean;
}) {
  const t = useT();
  const navigate = useNavigate();
  const client = useWorkerClient();
  const { accountIds, selected, loaded } = useSelectedAccounts();
  const { reading } = useReading(accountIds);
  const choices = useConnectionChoices();
  const noAccount = loaded && accountIds.length === 0;
  const pages = useInfiniteQuery({
    ...connectionsQuery(client, kind, closed, selected ?? undefined),
    enabled: loaded && !noAccount,
    placeholderData: keepPreviousData,
  });
  const first = pages.data?.pages[0];
  const listed = pages.data?.pages.flatMap((page) => page.connections);
  const connections = pages.isPlaceholderData ? undefined : listed;
  const nothing = first !== undefined && isEmpty(first);
  const listing = !noAccount && !pages.isError;
  const words = !listing ? undefined : wordsOf(kind, first?.counts, reading, t);
  const show = (search: { tab?: ConnectionKind | undefined; closed?: true | undefined }) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...search }), replace: true });
  const detail = useDetail(listed);
  const { shown } = detail;
  return (
    <main className="@container flex w-full flex-col">
      <ConnectionsMasthead words={words} />
      <PageBody page="connections">
        {noAccount && <EmptyCategoryState onAction={() => void navigate({ to: "/overview" })} />}
        {pages.isError && (
          <EmptyState role="alert" object="key">
            <EmptyStateTitle>{t("connections.error")}</EmptyStateTitle>
            <EmptyStateActions>
              <Button onClick={() => void pages.refetch()}>{t("overview.retry")}</Button>
            </EmptyStateActions>
          </EmptyState>
        )}
        {listing && nothing && <ConnectionsEmpty />}
        {listing && !nothing && (
          <ConnectionKinds
            shown={kind}
            counts={first?.counts}
            className="gap-5"
            onShow={(next) =>
              show({ tab: next === "accounts" ? undefined : next, closed: undefined })
            }
          >
            <TabsContent value={kind} className="flex min-w-0 flex-col gap-5">
              <ConnectionsContent
                kind={kind}
                connections={connections}
                counts={first?.counts}
                onOpen={detail.open}
              />
              {pages.hasNextPage && (
                <Button
                  variant="ghost"
                  className="self-start"
                  disabled={pages.isFetchingNextPage}
                  onClick={() => void pages.fetchNextPage()}
                >
                  {t("review.list.more")}
                </Button>
              )}
              {first !== undefined && first.closed > 0 && (
                <Button
                  variant="ghost"
                  className="self-start"
                  onClick={() => show({ closed: closed ? undefined : true })}
                >
                  {closed
                    ? t("connections.closed.hide")
                    : t("connections.closed.show", { count: first.closed })}
                </Button>
              )}
            </TabsContent>
          </ConnectionKinds>
        )}
      </PageBody>
      {shown !== null && (
        <ConnectionSheet
          domain={shown.connection.domain}
          name={shown.name}
          mark={shown.connection.mark}
          onClose={detail.close}
          onMark={(mark) => choices.mark(shown.connection.domain, mark)}
          onDismiss={() => {
            detail.close();
            choices.dismiss(shown.connection.domain, shown.name);
          }}
        />
      )}
    </main>
  );
}
