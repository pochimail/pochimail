import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./query/keys.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** Each type's emails still in the mailbox over these accounts: the sidebar's counts, one cache for every screen. */
export function useTypeCounts(accountIds: readonly string[], loaded: boolean) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.typeCounts(accountIds),
    queryFn: () => client.call("mailbox.types", { accountIds: [...accountIds] }),
    enabled: loaded,
  });
}

/** Emails with no type yet over these accounts: what the sidebar says is still being sorted. */
export function useUnclassified(accountIds: readonly string[], loaded: boolean) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.unclassified(accountIds),
    queryFn: () => client.call("mailbox.unclassified", { accountIds: [...accountIds] }),
    enabled: loaded,
  });
}
