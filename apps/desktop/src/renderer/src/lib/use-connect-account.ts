import { REGISTRATIONS, registrationOf } from "@pochimail/providers/registry";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { MAIL_ACCESS_KEY } from "./failure-words.ts";

type Outcome = OutputOf<"accounts.connect">;
type ConnectInput = InputOf<"accounts.connect">;
export type PasswordInput = Extract<ConnectInput, { password: string }>;
/** A provider that signs in on its own page. */
export type Provider = Exclude<ConnectInput, PasswordInput>["provider"];

/** Who the sign-in sentences name. */
export const vendorOf = (provider: Provider): string => {
  const { vendor, name } = registrationOf(provider);
  return vendor ?? name;
};

export type ProblemKey =
  | "connect.failed"
  | "connect.cancelled"
  | "connect.notConfigured"
  | "connect.noAddress"
  | "connect.mailAccess"
  | "connect.providerFailed"
  | "connect.adminApproval"
  | "connect.storageUnavailable";

const problemKey = (outcome: Outcome | undefined, threw: boolean): ProblemKey | undefined => {
  if (threw) return "connect.failed";
  if (outcome?.status === "cancelled") return "connect.cancelled";
  if (outcome?.status !== "failed") return undefined;
  if (outcome.reason === "not-configured") return "connect.notConfigured";
  if (outcome.reason === "no-address") return "connect.noAddress";
  if (outcome.reason === "mail-access") return MAIL_ACCESS_KEY;
  if (outcome.reason === "provider-failed") return "connect.providerFailed";
  if (outcome.reason === "admin-approval") return "connect.adminApproval";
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

/** Runs a sign-in; a connected account refreshes what lists it, then `onConnected` moves on. */
function useSignIn<Input>(
  call: (client: RpcClient, input: Input) => Promise<Outcome>,
  onConnected: (connected: Connected) => Promise<void>,
) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Input) => {
      const listing = client.call("accounts.list");
      const connecting = call(client, input);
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
}

export function useConnectPassword(onConnected: (connected: Connected) => Promise<void>) {
  const client = useWorkerClient();
  const connect = useSignIn(
    (worker, input: PasswordInput) => worker.call("accounts.connect", input),
    onConnected,
  );
  const cancel = useMutation({ mutationFn: () => client.call("accounts.cancelConnect") });
  return { connect, cancel };
}

export function useConnectAccount(onConnected: (connected: Connected) => Promise<void>) {
  const client = useWorkerClient();
  const connect = useSignIn(
    (worker, provider: Provider) => worker.call("accounts.connect", { provider }),
    onConnected,
  );
  const cancel = useMutation({ mutationFn: () => client.call("accounts.cancelConnect") });
  const waiting = connect.isPending;
  const provider = connect.variables ?? REGISTRATIONS[0]?.id ?? "";
  return {
    waiting,
    provider,
    problem: waiting
      ? undefined
      : problemKey(connect.isError ? undefined : connect.data?.outcome, connect.isError),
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
