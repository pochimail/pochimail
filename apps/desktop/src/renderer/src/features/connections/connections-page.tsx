import type { ConnectionKind } from "@pochimail/mailbox/policies/connections";
import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { TabsContent } from "@pochimail/ui/components/tabs";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { Reading } from "#renderer/lib/moves.ts";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { failedRead, type PageState, useInterruption } from "#renderer/lib/page-state.ts";
import { PageSay } from "#renderer/lib/pochi-voice.tsx";
import { connectionCountsQuery, connectionsQuery } from "#renderer/lib/query/overview-queries.ts";
import { type PochiWords, readingWords } from "#renderer/lib/reading-copy.ts";
import { useScanStatus } from "#renderer/lib/scan-status.tsx";
import { UnreadState } from "#renderer/lib/unread-state.tsx";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { ConnectionKinds } from "./connection-kinds.tsx";
import type { Connection } from "./connection-list.tsx";
import { ConnectionSheet } from "./connection-sheet.tsx";
import { ConnectionsContent, ConnectionsEmpty } from "./connections-content.tsx";
import type { ConnectionsSearch, MarkFilter } from "./list-filters.tsx";
import { useConnectionChoices } from "./use-connection-choices.ts";

type Counts = Readonly<Record<ConnectionKind, number>>;

function wordsOf(
  kind: ConnectionKind,
  first: { readonly counts: Counts; readonly closed: number } | undefined,
  reading: Reading | null,
  t: T,
): PochiWords | undefined {
  if (reading?.state === "reading") return { pose: "thinking", title: t("connections.reading") };
  if (reading !== null) return readingWords(reading, t);
  if (first === undefined) return { pose: "thinking", title: t("connections.loading") };
  if (isEmpty(first)) return { pose: "sleepy", title: t("connections.empty.title") };
  const { counts } = first;
  return counts[kind] === 0
    ? undefined
    : { pose: "idle", title: t(`connections.say.${kind}`, { count: counts[kind] }) };
}

const isEmpty = ({ counts, closed }: { readonly counts: Counts; readonly closed: number }) =>
  closed === 0 && Object.values(counts).every((count) => count === 0);

function useDetail(listed: readonly Connection[] | undefined) {
  const [opened, setOpened] = useState<{ connection: Connection; name: string } | null>(null);
  const current = listed?.find(({ domain }) => domain === opened?.connection.domain);
  return {
    shown: opened === null ? null : { ...opened, connection: current ?? opened.connection },
    open: (connection: Connection, name: string) => setOpened({ connection, name }),
    // A filtered list drops a company as its mark changes; the panel keeps showing the new one.
    mark: (mark: Connection["mark"]) =>
      setOpened((was) => was && { ...was, connection: { ...was.connection, mark } }),
    close: () => setOpened(null),
  };
}

/** What each company sent, left out while mail is still being read: it would be short. */
function useCompanyCounts(
  accountIds: readonly string[],
  selected: string | null,
  enabled: boolean,
) {
  const client = useWorkerClient();
  const scan = useScanStatus(accountIds);
  const counting = enabled && scan.known && !scan.active && !scan.paused;
  const counts = useQuery({
    ...connectionCountsQuery(client, selected ?? undefined),
    enabled: counting,
  });
  const companies = counting ? (counts.data?.companies ?? []) : [];
  const unopened = companies.filter((each) => each.newsletters > 0).map((each) => each.domain);
  // Not only while fetching: before the scan state is known the counts have not been asked yet.
  const loading = !scan.known || (counting && counts.isPending);
  return { companies, unopened, loading };
}

/** The banner: a failed read first, then what stops the mail, then what is listed. */
function useConnectionsSay(
  accountIds: readonly string[],
  pages: Pick<Parameters<typeof ConnectionsContent>[0]["pages"], "isError" | "refetch" | "data">,
  listed: ConnectionKind | undefined,
  reading: Reading | null,
): PageState | undefined {
  const t = useT();
  const interrupted = useInterruption(accountIds);
  if (pages.isError) return failedRead(t("connections.error"), () => void pages.refetch(), t);
  if (interrupted !== undefined) return interrupted;
  return listed === undefined ? undefined : wordsOf(listed, pages.data?.pages[0], reading, t);
}

function ConnectionsMasthead({ says }: { readonly says: PageState | undefined }) {
  const t = useT();
  return (
    <Masthead universe="linked">
      <MastheadTitle>{t("connections.title")}</MastheadTitle>
      {says !== undefined && <PageSay state={says} />}
    </Masthead>
  );
}

export function ConnectionsPage({
  kind,
  closed,
  mark,
  find,
}: {
  readonly kind: ConnectionKind;
  readonly closed: boolean;
  readonly mark: MarkFilter | undefined;
  readonly find: string;
}) {
  const navigate = useNavigate();
  const client = useWorkerClient();
  const { accountIds, selected, loaded } = useSelectedAccounts();
  const { reading } = useReading(accountIds);
  const choices = useConnectionChoices();
  const noAccount = loaded && accountIds.length === 0;
  const text = find.trim();
  const sent = useCompanyCounts(accountIds, selected, loaded && !noAccount);
  const pages = useInfiniteQuery({
    ...connectionsQuery(client, kind, closed, selected ?? undefined, {
      ...(mark === undefined ? {} : { mark }),
      ...(text === "" ? {} : { search: text }),
      ...(sent.unopened.length === 0 ? {} : { unopened: sent.unopened }),
    }),
    // The counts first, or companies would move to the top after the list is shown.
    enabled: loaded && !noAccount && !sent.loading,
    placeholderData: keepPreviousData,
    select: choices.shown,
  });
  const first = pages.data?.pages[0];
  const listed = pages.data?.pages.flatMap((page) => page.connections);
  const nothing = first !== undefined && isEmpty(first);
  const listing = !noAccount && !pages.isError;
  const says = useConnectionsSay(accountIds, pages, listing ? kind : undefined, reading);
  const show = (search: ConnectionsSearch) =>
    void navigate({ to: ".", search: (prev) => ({ ...prev, ...search }), replace: true });
  const detail = useDetail(listed);
  const { shown } = detail;
  return (
    <main className="@container flex w-full flex-col">
      <ConnectionsMasthead says={says} />
      <PageBody page="connections">
        {pages.isError && <UnreadState object="key" />}
        {listing && nothing && <ConnectionsEmpty />}
        {listing && !nothing && (
          <ConnectionKinds
            shown={kind}
            counts={first?.counts}
            className="gap-5"
            onShow={(next) =>
              show({
                tab: next === "accounts" ? undefined : next,
                closed: undefined,
                mark: undefined,
                find: undefined,
              })
            }
          >
            <TabsContent value={kind} className="flex min-w-0 flex-col gap-5">
              <ConnectionsContent
                pages={pages}
                kind={kind}
                closed={closed}
                mark={mark}
                find={find}
                companies={sent.companies}
                opened={shown?.connection.domain}
                onOpen={detail.open}
                onShow={show}
              />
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
          onMark={(chosen) => {
            detail.mark(chosen);
            choices.mark(shown.connection.domain, chosen, shown.name);
          }}
          onDismiss={() => {
            detail.close();
            choices.dismiss(shown.connection.domain, shown.name);
          }}
        />
      )}
    </main>
  );
}
