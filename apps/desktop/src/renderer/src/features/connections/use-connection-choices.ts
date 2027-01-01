import { type ConnectionMark, shownMark } from "@pochimail/mailbox/policies/connections";
import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import {
  type InfiniteData,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";

type Page = OutputOf<"connections.list">;
type Connection = Page["connections"][number];
type Choice =
  | InputOf<"connections.mark">
  | InputOf<"connections.restoreMarks">
  | InputOf<"connections.dismiss">;

const CHOICE_KEY = ["connections", "choice"];

const chosen = (choice: Choice, connection: Connection): Connection[] => {
  if (choice.domain !== connection.domain) return [connection];
  if ("mark" in choice) return [{ ...connection, mark: choice.mark }];
  if ("was" in choice)
    return [{ ...connection, mark: shownMark(choice.was.map(({ mark }) => mark)) }];
  return [];
};

const withChoices = <P extends Page>(
  data: InfiniteData<P>,
  choices: readonly Choice[],
): InfiniteData<P> => ({
  ...data,
  pages: data.pages.map((page) => ({
    ...page,
    connections: choices.reduce(
      (listed, choice) => listed.flatMap((each) => chosen(choice, each)),
      page.connections,
    ),
  })),
});

export function useConnectionChoices() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { selected } = useSelectedAccounts();
  const scope = selected === null ? {} : { accountId: selected };
  // Not returned from a mutation: its answer would wait for every list to be read again.
  const refresh = () => void queryClient.invalidateQueries({ queryKey: queryRoots.overview });
  // Drawn over the lists until saved, so a list read again meanwhile cannot take a choice back.
  const saving = useMutationState({
    filters: { mutationKey: CHOICE_KEY, status: "pending" },
    select: (mutation) => mutation.state.variables as Choice,
  });
  /** Puts a saved choice in the lists, dropping any read that began before it was saved. */
  const keep = async (_: unknown, choice: Choice) => {
    const lists = { queryKey: queryRoots.connectionLists };
    await queryClient.cancelQueries(lists);
    queryClient.setQueriesData<InfiniteData<Page>>(
      lists,
      (data) => data && withChoices(data, [choice]),
    );
  };
  const failed = (operation: string) => (error: unknown) => {
    logFailure(operation, error);
    toast.error(t("connections.failed"));
  };
  const dismiss = useMutation({
    mutationKey: CHOICE_KEY,
    mutationFn: (input: InputOf<"connections.dismiss">) =>
      client.call("connections.dismiss", input),
    onSuccess: keep,
    onSettled: refresh,
  });
  const restore = useMutation({
    mutationFn: (input: InputOf<"connections.restore">) =>
      client.call("connections.restore", input),
    onSettled: refresh,
  });
  const mark = useMutation({
    mutationKey: CHOICE_KEY,
    mutationFn: (input: InputOf<"connections.mark">) => client.call("connections.mark", input),
    onSuccess: keep,
    onSettled: refresh,
  });
  const restoreMarks = useMutation({
    mutationKey: CHOICE_KEY,
    mutationFn: (input: InputOf<"connections.restoreMarks">) =>
      client.call("connections.restoreMarks", input),
    onSuccess: keep,
    onSettled: refresh,
  });
  return {
    shown: <P extends Page>(data: InfiniteData<P>) => withChoices(data, saving),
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
