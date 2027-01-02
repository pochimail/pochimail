import { Button } from "@pochimail/ui/components/button";
import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadActs, MastheadTitle } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { reconnectNote } from "#renderer/lib/failure-words.ts";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { PochiVoice } from "#renderer/lib/pochi-voice.tsx";
import { accountsQuery, appStateQuery } from "#renderer/lib/query/account-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { NeedsReconnectState } from "./required-states.tsx";

const OVERVIEW = { page: "overview", universe: "overview", title: "overview.title" } as const;

const GATED = {
  "/overview": { ...OVERVIEW, object: "mailbox" },
  "/cleanup": { page: "cleanup", universe: "cleanup", title: "nav.cleanUp", object: "pigeonholes" },
  "/documents": {
    page: "documents",
    universe: "documents",
    title: "documents.title",
    object: "cabinet",
  },
  "/connections": {
    page: "connections",
    universe: "linked",
    title: "connections.title",
    object: "key",
  },
  "/activity": {
    page: "activity",
    universe: "activity",
    title: "activity.title",
    object: "ledger",
  },
} as const;

/** The page the route would have shown, with why it cannot in its banner. */
function GatedPage({ say, line }: { readonly say: ReactNode; readonly line: string }) {
  const t = useT();
  const { pathname } = useLocation();
  const shown = GATED[pathname as keyof typeof GATED] ?? GATED["/overview"];
  return (
    <main className="@container flex w-full flex-col">
      <Masthead universe={shown.universe}>
        <MastheadTitle>{t(shown.title)}</MastheadTitle>
        {say}
      </Masthead>
      <PageBody page={shown.page}>
        <EmptyState object={shown.object}>
          <EmptyStateTitle>{line}</EmptyStateTitle>
        </EmptyState>
      </PageBody>
    </main>
  );
}

function NoAccountPage() {
  const t = useT();
  const navigate = useNavigate();
  return (
    <GatedPage
      line={t("state.noAccount.body")}
      say={
        <>
          <PochiVoice pose="sleepy" title={t("state.noAccount.title")} />
          <MastheadActs>
            <Button onClick={() => void navigate({ to: "/connect" })}>
              {t("overview.empty.action")}
            </Button>
          </MastheadActs>
        </>
      }
    />
  );
}

function SignedOutPage({
  lost,
  account,
}: {
  readonly lost: ReturnType<typeof useNeedsReauth>[number];
  /** Carries the registration id; the lost sign-in only carries a name to show. */
  readonly account: { readonly displayName: string; readonly provider: string };
}) {
  const client = useWorkerClient();
  const t = useT();
  const navigate = useNavigate();
  const reconnect = useReconnect();
  const { data: state } = useQuery(appStateQuery(client));
  const note =
    reconnectNote(lost.reason, t) ?? (state?.sessionSignIn ? t("signIn.eachLaunch") : undefined);
  return (
    <GatedPage
      line={t("state.unread.body")}
      say={
        <NeedsReconnectState
          name={account.displayName}
          provider={account.provider}
          note={note}
          onAction={() => void reconnect(lost.accountId)}
          onSecondary={() => void navigate({ to: "/settings", search: (prev) => prev })}
        />
      }
    />
  );
}

/** `children` sit over the page, and only while there is a page to sit over. */
export function AccountGate({ children }: { readonly children: ReactNode }) {
  const client = useWorkerClient();
  const needsReauth = useNeedsReauth();
  const { account } = useSearch({ strict: false });
  const accounts = useQuery(accountsQuery(client));
  if (accounts.data?.length === 0) return <NoAccountPage />;
  const shown = (accounts.data ?? []).filter(
    (item) => account === undefined || item.id === account,
  );
  const lost = shown.map((item) => needsReauth.find((entry) => entry.accountId === item.id));
  const first = lost.every((entry) => entry !== undefined) ? lost[0] : undefined;
  if (first !== undefined && shown[0] !== undefined) {
    return <SignedOutPage lost={first} account={shown[0]} />;
  }
  return (
    <>
      <Outlet />
      {children}
    </>
  );
}
