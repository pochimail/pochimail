import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";

export type ServiceChoice = Pick<InputOf<"services.choose">, "level" | "pinned">;

type Change = {
  readonly domain: string;
  readonly to: ServiceChoice;
  readonly was: ServiceChoice;
  readonly said: string;
};

export function useServiceChoice() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { selected } = useSelectedAccounts();
  const save = useMutation({
    mutationFn: ({ domain, to }: Pick<Change, "domain" | "to">) =>
      client.call("services.choose", {
        domain,
        ...to,
        ...(selected === null ? {} : { accountId: selected }),
      }),
    onError: (error) => {
      logFailure("services.choose", error);
      toast.error(t("services.choice.failed"));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryRoots.overview }),
  });
  return ({ domain, to, was, said }: Change) =>
    save.mutate(
      { domain, to },
      { onSuccess: () => undoToast(said, () => save.mutate({ domain, to: was })) },
    );
}
