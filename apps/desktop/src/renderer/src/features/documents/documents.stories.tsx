import { Button } from "@pochimail/ui/components/button";
import {
  Masthead,
  MastheadActs,
  MastheadHeader,
  MastheadTitle,
} from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import type * as React from "react";
import { PochiVoice } from "#renderer/lib/pochi-voice.tsx";
import { WorkerClientProvider } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import { actionText, saysText } from "./documents-copy.ts";
import { DocumentsStates } from "./documents-states.tsx";
import { type KindRow, type Kinds, pochiSays, type SaveAnswer, sheetOf } from "./documents-view.ts";
import { Library } from "./library.tsx";

const LONG_PATH =
  "/Volumes/Shared drives/Household administration and paperwork/Finance/Invoices and receipts from utility companies/2026";

const row = (
  kind: KindRow["kind"],
  count: number,
  saved: number,
  folder: string | null = "/Users/me/Documents/Pochimail",
): KindRow => ({
  kind,
  count,
  saved,
  destination: folder === null ? null : { folder, own: folder !== "/Users/me/Documents/Pochimail" },
});

const kinds = (
  rows: KindRow[],
  unread = 0,
  fallback: string | null = "/Users/me/Documents",
): Kinds => ({
  kinds: (["invoice", "payslip", "id", "contract", "ticket", "other"] as const).map(
    (name) => rows.find((each) => each.kind === name) ?? row(name, 0, 0),
  ),
  fallback,
  folders: { default: fallback, kinds: {} },
  unread,
  unreachable: null,
});

const READY = kinds([
  row("invoice", 1359, 462, LONG_PATH),
  row("payslip", 309, 93),
  row("id", 75, 30),
  row("contract", 163, 59),
  row("ticket", 296, 92),
  row("other", 198, 69),
]);
const HUGE = kinds([
  row("invoice", 10_412, 2291, LONG_PATH),
  row("payslip", 1309, 785),
  row("id", 275, 110),
  row("contract", 863, 311),
  row("ticket", 2296, 253),
  row("other", 3085, 154),
]);
const noop = () => {};
// The library asks for a worker client and a router on render, and uses them only on a press.
const CLIENT = {} as RpcClient;
const QUERIES = new QueryClient();

const LIST = {
  files: [],
  query: {
    isError: false,
    isPending: true,
    isPlaceholderData: false,
    hasNextPage: false,
  },
} as unknown as React.ComponentProps<typeof Library>["list"];

function Page({
  found,
  status = "ready",
  answer,
  folderFailed = false,
}: {
  readonly found: Kinds | undefined;
  readonly status?: "ready" | "error" | "no-account";
  readonly answer?: SaveAnswer;
  readonly folderFailed?: boolean;
}) {
  const t = useT();
  const pochi = pochiSays({ status, found, answer, folderFailed });
  const sheet = sheetOf({ status, found });
  return (
    <main className="@container flex w-full flex-col bg-card">
      <Masthead universe="documents">
        <MastheadHeader>
          <MastheadTitle>{t("documents.title")}</MastheadTitle>
        </MastheadHeader>
        <PochiVoice role="status" pose={pochi.state}>
          {saysText(t, pochi.says)}
        </PochiVoice>
        {pochi.action !== "none" && (
          <MastheadActs>
            <Button onClick={noop}>{actionText(t, pochi.action, 1600)}</Button>
          </MastheadActs>
        )}
      </Masthead>
      <div className="flex min-w-0 flex-col gap-6 px-5 pt-4 pb-16 @tablet:px-10">
        {sheet !== "library" ? (
          <DocumentsStates sheet={sheet} unread={found?.unread ?? 0} />
        ) : (
          found !== undefined && (
            <Library
              kinds={found.kinds}
              shown="invoice"
              list={LIST}
              savingId={undefined}
              blocked={false}
              problemOf={() => undefined}
              onShow={noop}
              onSave={noop}
              onChangeFolder={noop}
            />
          )
        )}
      </div>
    </main>
  );
}

const of = (props: React.ComponentProps<typeof Page>) => ({ render: () => <Page {...props} /> });

export default {
  title: "Screens/Documents",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story: () => React.ReactElement) => (
      <QueryClientProvider client={QUERIES}>
        <WorkerClientProvider client={CLIENT}>
          <RouterProvider
            router={createRouter({
              history: createMemoryHistory(),
              routeTree: createRootRoute({
                component: () => (
                  <div className="w-full max-w-300">
                    <Story />
                  </div>
                ),
              }),
            })}
          />
        </WorkerClientProvider>
      </QueryClientProvider>
    ),
  ],
};

export const Loading = of({ found: undefined });
export const FirstRead = of({ found: kinds([], 1200) });
export const Ready = of({ found: READY });
export const NeedsFolder = of({ found: kinds([row("invoice", 34, 0, null)], 0, null) });
export const AllSaved = of({ found: kinds([row("invoice", 34, 34)]) });
export const Saved = of({
  found: kinds([row("invoice", 34, 34)]),
  answer: { status: "done", saved: 34, alreadySaved: 0, failed: 0 },
});
export const SavedSome = of({
  found: READY,
  answer: { status: "done", saved: 30, alreadySaved: 0, failed: 4 },
});
export const SaveFailed = of({ found: READY, answer: { status: "failed" } });
export const FolderFailed = of({ found: READY, folderFailed: true });
export const Empty = of({ found: kinds([]) });
export const Failed = of({ found: undefined, status: "error" });
export const RefreshFailed = of({ found: READY, status: "error" });
export const NoAccount = of({ found: undefined, status: "no-account" });
export const Extreme = of({ found: HUGE });
export const Narrow = {
  ...Ready,
  decorators: [
    (Story: () => React.ReactElement) => (
      <div className="w-180">
        <Story />
      </div>
    ),
  ],
};
