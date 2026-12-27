import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";

type Outcome = OutputOf<"accounts.connect">;
export type Provider = InputOf<"accounts.connect">["provider"];

export type ProblemKey =
  | "connect.failed"
  | "connect.cancelled"
  | "connect.notConfigured"
  | "connect.noAddress"
  | "connect.providerFailed"
  | "connect.outlook.noAddress"
  | "connect.outlook.providerFailed"
  | "connect.storageUnavailable";

const problemKey = (
  outcome: Outcome | undefined,
  threw: boolean,
  provider: Provider,
): ProblemKey | undefined => {
  if (threw) return "connect.failed";
  if (outcome?.status === "cancelled") return "connect.cancelled";
  if (outcome?.status !== "failed") return undefined;
  if (outcome.reason === "not-configured") return "connect.notConfigured";
  const outlook = provider === "microsoft";
  if (outcome.reason === "no-address")
    return outlook ? "connect.outlook.noAddress" : "connect.noAddress";
  if (outcome.reason === "provider-failed")
    return outlook ? "connect.outlook.providerFailed" : "connect.providerFailed";
  if (outcome.reason === "storage-unavailable") return "connect.storageUnavailable";
  return "connect.failed";
};

type Settled = Extract<Outcome, { status: "connected" | "already-connected" }>;

const settledOf = (outcome: Outcome): Settled | undefined => {
  switch (outcome.status) {
    case "connected":
    case "already-connected":
      return outcome;
    case "cancelled":
    case "failed":
      return undefined;
    default:
      return outcome satisfies never;
  }
};

export type Connected = { readonly outcome: Settled; readonly firstAccount: boolean };

export function useConnectAccount(onConnected: (connected: Connected) => Promise<void>) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const connect = useMutation({
    mutationFn: async (provider: Provider) => {
      const listing = client.call("accounts.list");
      const connecting = client.call("accounts.connect", { provider });
      const [existing, outcome] = await Promise.allSettled([listing, connecting]);
      if (outcome.status === "rejected") throw outcome.reason;
      return {
        outcome: outcome.value,
        firstAccount: existing.status === "rejected" || existing.value.length === 0,
      };
    },
    onSuccess: async ({ outcome, firstAccount }) => {
      const settled = settledOf(outcome);
      if (settled === undefined) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.accounts() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.appState() });
      await onConnected({ outcome: settled, firstAccount });
    },
  });
  const cancel = useMutation({ mutationFn: () => client.call("accounts.cancelConnect") });
  const waiting = connect.isPending;
  const provider = connect.variables ?? "google";
  return {
    waiting,
    provider,
    problem: waiting
      ? undefined
      : problemKey(connect.isError ? undefined : connect.data?.outcome, connect.isError, provider),
    outcome: connect.data?.outcome,
    cancelling: cancel.isPending || cancel.isSuccess,
    start: (chosen: Provider) => {
      connect.reset();
      cancel.reset();
      connect.mutate(chosen);
    },
    cancel: () => cancel.mutate(),
  };
}
