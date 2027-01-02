import { EmptyStateDescription } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { Outlet, useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { reconnectNote } from "#renderer/lib/failure-words.ts";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { accountsQuery, appStateQuery } from "#renderer/lib/query/account-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { NeedsReconnectState } from "./required-states.tsx";

/** `children` sit over the page, and only while there is a page to sit over. */
export function ReconnectGate({ children }: { readonly children: ReactNode }) {
  const client = useWorkerClient();
  const t = useT();
  const navigate = useNavigate();
  const reconnect = useReconnect();
  const needsReauth = useNeedsReauth();
  const { account } = useSearch({ strict: false });
  const accounts = useQuery(accountsQuery(client));
  const { data: state } = useQuery(appStateQuery(client));
  const shown = (accounts.data ?? []).filter(
    (item) => account === undefined || item.id === account,
  );
  const lost = shown.map((item) => needsReauth.find((entry) => entry.accountId === item.id));
  const first = lost.every((entry) => entry !== undefined) ? lost[0] : undefined;
  if (first === undefined)
    return (
      <>
        <Outlet />
        {children}
      </>
    );
  const note = reconnectNote(first.reason, t);
  return (
    <NeedsReconnectState
      provider={first.provider}
      onAction={() => void reconnect(first.accountId)}
      onSecondary={() => void navigate({ to: "/settings", search: (prev) => prev })}
    >
      {note !== undefined && <EmptyStateDescription>{note}</EmptyStateDescription>}
      {state?.sessionSignIn && (
        <EmptyStateDescription>{t("signIn.eachLaunch")}</EmptyStateDescription>
      )}
    </NeedsReconnectState>
  );
}
