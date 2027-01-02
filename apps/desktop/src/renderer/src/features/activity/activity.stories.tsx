import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { darkDecorator } from "@pochimail/ui/components/story-utils";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type * as React from "react";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { UnreadState } from "#renderer/lib/unread-state.tsx";
import { ActivityEmpty } from "./activity-empty.tsx";
import { ActivityRow, RowEnd, UndoingRow } from "./activity-row.tsx";
import { ActivityTiles } from "./activity-tiles.tsx";
import type { ActivityEntry } from "./activity-words.ts";

const AT = "2026-12-20T10:31:00.000Z";
const entry = (over: Partial<ActivityEntry> & Pick<ActivityEntry, "actionId" | "kind">) => ({
  messageCount: 96,
  changedCount: over.messageCount ?? 96,
  unsubscribed: 0,
  accounts: 1,
  restored: 0,
  senders: { total: 2, first: [] },
  automatic: false,
  outcome: "applied" as const,
  undoFailed: false,
  at: AT,
  undo: "available" as const,
  ...over,
});

const READY: ActivityEntry[] = [
  entry({ actionId: "a", kind: "archive", messageCount: 4, changedCount: 3, outcome: "partial" }),
  entry({ actionId: "b", kind: "trash", messageCount: 742, accounts: 2 }),
  entry({ actionId: "g", kind: "archive", messageCount: 18, automatic: true }),
  entry({ actionId: "c", kind: "archive", messageCount: 13_232, unsubscribed: 37 }),
  entry({ actionId: "d", kind: "unsubscribe", messageCount: 5, undo: "irreversible" }),
  entry({
    actionId: "e",
    kind: "archive",
    messageCount: 12,
    changedCount: 0,
    outcome: "failed",
    undo: "unavailable",
  }),
  entry({ actionId: "f", kind: "untrash", messageCount: 96, undo: "unavailable" }),
];
const MANY: ActivityEntry[] = [
  entry({ actionId: "m0", kind: "trash", messageCount: 104_882, unsubscribed: 3_412, accounts: 3 }),
  entry({
    actionId: "m1",
    kind: "archive",
    messageCount: 16_800,
    changedCount: 1_300,
    outcome: "partial",
  }),
  ...Array.from({ length: 10 }, (_, i) =>
    entry({ actionId: `m${i + 2}`, kind: "archive", messageCount: 2_400 * (i + 1), accounts: 3 }),
  ),
];

function Page({
  rows,
  undoing,
  scale = 1,
  stale = false,
  children,
}: {
  readonly rows?: ActivityEntry[];
  readonly undoing?: string;
  readonly scale?: number;
  readonly stale?: boolean;
  readonly children?: React.ReactNode;
}) {
  const t = useT();
  return (
    <main className="@container flex w-full flex-col bg-card">
      <Masthead universe="activity">
        <MastheadTitle>{t("activity.title")}</MastheadTitle>
      </Masthead>
      <div className="flex min-w-0 flex-col gap-8 px-5 pt-6 pb-16 @tablet:px-10">
        {children}
        {rows !== undefined && (
          <>
            {stale && (
              <EmptyState role="alert" size="panel" object="ledger">
                <EmptyStateTitle>{t("activity.error.stale")}</EmptyStateTitle>
                <EmptyStateActions>
                  <Button variant="link" size="inline">
                    {t("overview.retry")}
                  </Button>
                </EmptyStateActions>
              </EmptyState>
            )}
            <ActivityTiles
              counts={{ archive: 1_248 * scale, trash: 744 * scale, unsubscribe: 32 * scale }}
              show={undefined}
              onShow={() => undefined}
            />
            <section className="flex min-w-0 flex-col gap-1">
              <SectionTitle>{t("activity.today")}</SectionTitle>
              <ul className="m-0 flex list-none flex-col p-0">
                {rows.map((row) =>
                  row.actionId === undoing ? (
                    <UndoingRow key={row.actionId} entry={row} />
                  ) : (
                    <ActivityRow
                      key={row.actionId}
                      entry={row}
                      names={row.outcome === "failed" ? "" : "Status Monitor, Build Alerts +3"}
                      onOpen={() => undefined}
                    >
                      {(titleId) => (
                        <RowEnd
                          entry={row}
                          describedBy={titleId}
                          onUndo={() => undefined}
                          onCancel={() => undefined}
                        />
                      )}
                    </ActivityRow>
                  ),
                )}
              </ul>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function Empty() {
  return (
    <Page>
      <ActivityEmpty />
    </Page>
  );
}

function Failed() {
  return (
    <Page>
      <UnreadState object="ledger" />
    </Page>
  );
}

export default {
  title: "Screens/Activity",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story: () => React.ReactElement) => (
      <QueryClientProvider client={new QueryClient()}>
        <div className="w-full">
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
};

export const Loading = {
  render: () => (
    <Page>
      <Skeleton className="h-24 w-full max-w-88" />
      <Skeleton className="h-16" />
      <Skeleton className="h-16" />
    </Page>
  ),
};
export const Ready = { render: () => <Page rows={READY} /> };
export const Undoing = { render: () => <Page rows={READY} undoing="b" /> };
export const NothingYet = { render: () => <Empty /> };
export const LoadFailed = { render: () => <Failed /> };
export const RefreshFailed = { render: () => <Page rows={READY} stale /> };
export const LongHistory = { render: () => <Page rows={MANY} scale={400} /> };
export const Narrow = {
  ...Ready,
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-90 max-w-full">
        <Story />
      </div>
    ),
  ],
};

const dark = [darkDecorator];
export const ReadyDark = { ...Ready, decorators: dark };
export const UndoingDark = { ...Undoing, decorators: dark };
export const NothingYetDark = { ...NothingYet, decorators: dark };
