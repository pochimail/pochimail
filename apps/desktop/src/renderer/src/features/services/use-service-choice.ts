import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";

export type ServiceChange = Pick<InputOf<"services.choose">, "level" | "pinned" | "status">;

export function useServiceChoice() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { selected } = useSelectedAccounts();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryRoots.overview });
  const save = useMutation({
    mutationFn: (input: InputOf<"services.choose">) => client.call("services.choose", input),
    onSettled: refresh,
  });
  const restore = useMutation({
    mutationFn: (input: InputOf<"services.restore">) => client.call("services.restore", input),
    onSettled: refresh,
  });
  const failed = (operation: string) => (error: unknown) => {
    logFailure(operation, error);
    toast.error(t("services.choice.failed"));
  };
  // Promises, not mutate callbacks: those are dropped by a second choice or an unmount.
  return (domain: string, change: ServiceChange, said: string) =>
    void save
      .mutateAsync({ domain, ...change, ...(selected === null ? {} : { accountId: selected }) })
      .then(
        ({ was }) =>
          undoToast(said, () => {
            restore.mutateAsync({ domain, was }).catch(failed("services.restore"));
          }),
        failed("services.choose"),
      );
}
