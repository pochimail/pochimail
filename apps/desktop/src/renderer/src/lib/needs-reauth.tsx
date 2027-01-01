import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type QueryClient, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { queryKeys } from "./query/keys.ts";
import type { AccountEvent } from "./query/worker-events.ts";
import { useWorkerClient } from "./worker-context.tsx";

type NeedsReauthAccounts = OutputOf<"app.state">["needsReauth"];

const NONE: NeedsReauthAccounts = [];

export const recordAccountEvent = (queryClient: QueryClient, event: AccountEvent): void => {
  queryClient.setQueryData<NeedsReauthAccounts>(queryKeys.needsReauth(), (current = NONE) => {
    const others = current.filter((account) => account.accountId !== event.accountId);
    return event.type === "NeedsReauth"
      ? [
          ...others,
          {
            accountId: event.accountId,
            provider: event.provider,
            ...(event.mailAccessMissing ? { mailAccessMissing: true as const } : {}),
          },
        ]
      : others;
  });
};

const needsReauthQuery = (client: RpcClient) => ({
  queryKey: queryKeys.needsReauth(),
  queryFn: async (): Promise<NeedsReauthAccounts> => (await client.call("app.state")).needsReauth,
  staleTime: Number.POSITIVE_INFINITY,
});

export const seedNeedsReauth = (queryClient: QueryClient, client: RpcClient): Promise<void> =>
  queryClient.prefetchQuery(needsReauthQuery(client));

export const useNeedsReauth = (): NeedsReauthAccounts =>
  useQuery(needsReauthQuery(useWorkerClient())).data ?? NONE;

export const useSignedOut = (accountIds: readonly string[]): readonly string[] => {
  const needsReauth = useNeedsReauth();
  return accountIds.filter((id) => needsReauth.some((entry) => entry.accountId === id));
};

type ReconnectFailure = Extract<OutputOf<"accounts.reconnect">, { status: "failed" }>["reason"];

const reconnectProblem = (reason: ReconnectFailure) => {
  if (reason === "mail-access") return "connect.mailAccess";
  if (reason === "wrong-account") return "reconnect.wrongAccount";
  if (reason === "admin-approval") return "connect.adminApproval";
  return "reconnect.failed";
};

let latestAttempt = 0;

export function useReconnect(): (accountId: string) => Promise<void> {
  const client = useWorkerClient();
  const t = useT();
  const navigate = useNavigate();
  return useCallback(
    async function reconnect(accountId: string): Promise<void> {
      latestAttempt += 1;
      const attempt = latestAttempt;
      const outcome = await client
        .call("accounts.reconnect", { accountId })
        .catch((error: unknown) => {
          logFailure("accounts.reconnect", error);
          return { status: "failed", reason: "unknown" } as const;
        });
      if (outcome.status === "reconnected" || attempt !== latestAttempt) return;
      if (outcome.status === "password-needed") {
        await navigate({ to: "/settings", search: { reconnect: accountId } });
        return;
      }
      const action = { label: t("connect.retry"), onClick: () => void reconnect(accountId) };
      if (outcome.status === "cancelled") {
        toast(t("connect.cancelled"), { action });
        return;
      }
      toast.error(t(reconnectProblem(outcome.reason)), { action });
    },
    [client, navigate, t],
  );
}
