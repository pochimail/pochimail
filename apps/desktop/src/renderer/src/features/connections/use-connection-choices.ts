import type { ConnectionMark } from "@pochimail/mailbox/policies/connections";
import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf } from "#shared/ipc/contract.ts";

export function useConnectionChoices() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { selected } = useSelectedAccounts();
  const scope = selected === null ? {} : { accountId: selected };
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryRoots.overview });
  const failed = (operation: string) => (error: unknown) => {
    logFailure(operation, error);
    toast.error(t("connections.failed"));
  };
  const dismiss = useMutation({
    mutationFn: (input: InputOf<"connections.dismiss">) =>
      client.call("connections.dismiss", input),
    onSettled: refresh,
  });
  const restore = useMutation({
    mutationFn: (input: InputOf<"connections.restore">) =>
      client.call("connections.restore", input),
    onSettled: refresh,
  });
  const mark = useMutation({
    mutationFn: (input: InputOf<"connections.mark">) => client.call("connections.mark", input),
    onSettled: refresh,
  });
  const restoreMarks = useMutation({
    mutationFn: (input: InputOf<"connections.restoreMarks">) =>
      client.call("connections.restoreMarks", input),
    onSettled: refresh,
  });
  return {
    dismiss: (domain: string, name: string) =>
      void dismiss.mutateAsync({ domain, ...scope }).then(
        ({ accountIds }) =>
          undoToast(t("connections.removed", { name }), () => {
            restore.mutateAsync({ domain, accountIds }).catch(failed("connections.restore"));
          }),
        failed("connections.dismiss"),
      ),
    mark: (domain: string, chosen: ConnectionMark | null) =>
      void mark.mutateAsync({ domain, mark: chosen, ...scope }).then(
        ({ was }) =>
          undoToast(
            chosen === null ? t("connections.status.cleared") : t(`connections.marked.${chosen}`),
            () => {
              restoreMarks.mutateAsync({ domain, was }).catch(failed("connections.restoreMarks"));
            },
          ),
        failed("connections.mark"),
      ),
  };
}
