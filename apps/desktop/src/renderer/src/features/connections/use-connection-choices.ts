import { CONNECTION_MARKS, type ConnectionMark } from "@pochimail/mailbox/policies/connections";
import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { type InfiniteData, useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";

type Lists = InfiniteData<OutputOf<"connections.list">>;
type Connection = OutputOf<"connections.list">["connections"][number];

export function useConnectionChoices() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { selected } = useSelectedAccounts();
  const scope = selected === null ? {} : { accountId: selected };
  // Not returned from a mutation: its answer would wait for every list to be read again.
  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryRoots.overview });
  /** Shows a choice in the lists before it is saved, and hands back how to take it off. */
  const show = async (domain: string, change: (connection: Connection) => Connection[]) => {
    const lists = { queryKey: queryRoots.connectionLists };
    await queryClient.cancelQueries(lists);
    const before = queryClient.getQueriesData<Lists>(lists);
    queryClient.setQueriesData<Lists>(
      lists,
      (data) =>
        data && {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            connections: page.connections.flatMap((each) =>
              each.domain === domain ? change(each) : [each],
            ),
          })),
        },
    );
    return () => {
      for (const [key, data] of before) queryClient.setQueryData(key, data);
    };
  };
  const rollBack = (_: Error, __: unknown, undo: (() => void) | undefined) => undo?.();
  const failed = (operation: string) => (error: unknown) => {
    logFailure(operation, error);
    toast.error(t("connections.failed"));
  };
  const dismiss = useMutation({
    mutationFn: (input: InputOf<"connections.dismiss">) =>
      client.call("connections.dismiss", input),
    onMutate: ({ domain }) => show(domain, () => []),
    onError: rollBack,
    onSettled: refresh,
  });
  const restore = useMutation({
    mutationFn: (input: InputOf<"connections.restore">) =>
      client.call("connections.restore", input),
    onSettled: refresh,
  });
  const mark = useMutation({
    mutationFn: (input: InputOf<"connections.mark">) => client.call("connections.mark", input),
    onMutate: ({ domain, mark }) => show(domain, (each) => [{ ...each, mark }]),
    onError: rollBack,
    onSettled: refresh,
  });
  const restoreMarks = useMutation({
    mutationFn: (input: InputOf<"connections.restoreMarks">) =>
      client.call("connections.restoreMarks", input),
    // The list names the last of the marks the accounts held, as the server does.
    onMutate: ({ domain, was }) => {
      const mark = CONNECTION_MARKS.findLast((m) => was.some((each) => each.mark === m)) ?? null;
      return show(domain, (each) => [{ ...each, mark }]);
    },
    onError: rollBack,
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
    mark: (domain: string, chosen: ConnectionMark | null, name: string) =>
      void mark.mutateAsync({ domain, mark: chosen, ...scope }).then(
        ({ was }) =>
          undoToast(
            t("connections.status.of", {
              status:
                chosen === null
                  ? t("connections.status.cleared")
                  : t(`connections.marked.${chosen}`),
              name,
            }),
            () => {
              restoreMarks.mutateAsync({ domain, was }).catch(failed("connections.restoreMarks"));
            },
          ),
        failed("connections.mark"),
      ),
  };
}
