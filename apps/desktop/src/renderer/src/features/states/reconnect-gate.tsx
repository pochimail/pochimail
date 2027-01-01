import { useQuery } from "@tanstack/react-query";
import { Outlet, useNavigate, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { accountsQuery, appStateQuery } from "#renderer/lib/query/account-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { NeedsReconnectState } from "./required-states.tsx";

/** `children` sit over the page, and only while there is a page to sit over. */
export function ReconnectGate({ children }: { readonly children: ReactNode }) {
  const client = useWorkerClient();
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
  return first === undefined ? (
    <>
      <Outlet />
      {children}
    </>
  ) : (
    <NeedsReconnectState
      provider={first.provider}
      sessionSignIn={state?.sessionSignIn ?? false}
      mailAccessMissing={first.mailAccessMissing ?? false}
      onAction={() => void reconnect(first.accountId)}
      onSecondary={() => void navigate({ to: "/settings", search: (prev) => prev })}
    />
  );
}
