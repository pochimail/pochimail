import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type QueryClient, useQuery } from "@tanstack/react-query";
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
      ? [...others, { accountId: event.accountId, provider: event.provider }]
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

export function useReconnect(): (accountId: string) => Promise<void> {
  const client = useWorkerClient();
  const t = useT();
  return useCallback(
    async (accountId) => {
      const outcome = await client
        .call("accounts.reconnect", { accountId })
        .catch((error: unknown) => {
          logFailure("accounts.reconnect", error);
          return { status: "failed", reason: "unknown" } as const;
        });
      if (outcome.status !== "failed") return;
      toast.error(
        t(outcome.reason === "wrong-account" ? "reconnect.wrongAccount" : "reconnect.failed"),
      );
    },
    [client, t],
  );
}
