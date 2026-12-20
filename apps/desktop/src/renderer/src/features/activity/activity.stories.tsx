import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadTitle, ScenesProvider } from "@pochimail/ui/components/masthead";
import { PillRadioGroup, PillRadioGroupItem } from "@pochimail/ui/components/pill-radio-group";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { darkDecorator } from "@pochimail/ui/components/story-utils";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type * as React from "react";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { ActivityEmpty } from "./activity-empty.tsx";
import { type ActivityEntry, ActivityRow, UndoingRow } from "./activity-row.tsx";
import { ActivitySummary } from "./activity-summary.tsx";

const AT = "2026-12-20T10:31:00.000Z";
const days = (scale: number) =>
  [
    3, 0, 5, 2, 8, 1, 0, 4, 12, 3, 0, 2, 6, 1, 9, 0, 3, 2, 14, 4, 1, 0, 7, 3, 2, 18, 5, 0, 6, 11,
  ].map((emails, i) => ({
    date: `2026-11-${String(i + 1).padStart(2, "0")}`,
    emails: emails * scale,
  }));
const entry = (over: Partial<ActivityEntry> & Pick<ActivityEntry, "actionId" | "kind">) => ({
  messageCount: 96,
  changedCount: over.messageCount ?? 96,
  unsubscribed: 0,
  accounts: 1,
  outcome: "applied" as const,
  undoFailed: false,
  at: AT,
  undo: "available" as const,
  ...over,
});

const READY: ActivityEntry[] = [
  entry({ actionId: "a", kind: "archive", messageCount: 4, changedCount: 3, outcome: "partial" }),
  entry({ actionId: "b", kind: "trash", messageCount: 742, accounts: 2 }),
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
  const locale = useLocale();
  return (
    <main className="@container flex w-full flex-col bg-card">
      <Masthead u="activity">
        <MastheadTitle>{t("activity.title")}</MastheadTitle>
        <p className="m-0 mt-1 text-ui break-words text-muted-foreground">
          {t("activity.subtitle")}
        </p>
      </Masthead>
      <div className="flex min-w-0 flex-col gap-8 px-5 pt-6 pb-16 @tablet:px-10">
        {children}
        {rows !== undefined && (
          <>
            {stale && (
              <EmptyState
                role="alert"
                size="panel"
                object="ledger"
                title={t("activity.error.stale")}
                action={{ label: t("overview.retry"), onClick: () => undefined }}
              />
            )}
            <ActivitySummary days={days(scale)} locale={locale} t={t} />
            <PillRadioGroup aria-label={t("activity.filter.label")} value="all">
              <PillRadioGroupItem value="all">{t("activity.filter.all")}</PillRadioGroupItem>
              <PillRadioGroupItem value="undo">
                {t("activity.filter.undo", { count: 1_240 * scale })}
              </PillRadioGroupItem>
              <PillRadioGroupItem value="look">
                {t("activity.filter.look", { count: 2 })}
              </PillRadioGroupItem>
            </PillRadioGroup>
            <section className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 className={SECTION_TITLE_CLASS}>{t("activity.today")}</h2>
                <p className="m-0 max-w-prose text-caption text-muted-foreground">
                  {t("activity.intro")}
                </p>
              </div>
              <ul className="m-0 flex list-none flex-col border-t p-0">
                {rows.map((row) =>
                  row.actionId === undoing ? (
                    <UndoingRow key={row.actionId} entry={row} time="10:31" />
                  ) : (
                    <ActivityRow
                      key={row.actionId}
                      entry={row}
                      time="10:31"
                      busy={undoing !== undefined}
                      onUndo={() => undefined}
                    />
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
  const t = useT();
  return (
    <Page>
      <ActivityEmpty onPlan={() => undefined} t={t} />
    </Page>
  );
}

function Failed() {
  const t = useT();
  return (
    <Page>
      <EmptyState
        role="alert"
        object="ledger"
        title={t("activity.error.title")}
        action={{ label: t("overview.retry"), onClick: () => undefined }}
      />
    </Page>
  );
}

export default {
  title: "Screens/Activity",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-full">
        <Story />
      </div>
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
export const ScenesOff = {
  ...Ready,
  decorators: [
    (Story: () => React.ReactElement) => (
      <ScenesProvider scenes={false}>
        <Story />
      </ScenesProvider>
    ),
  ],
};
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
