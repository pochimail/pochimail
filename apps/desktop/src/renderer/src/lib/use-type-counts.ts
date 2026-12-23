import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./query/keys.ts";
import { useWorkerClient } from "./worker-context.tsx";

export function useTypeCounts(accountIds: readonly string[], loaded: boolean) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.typeCounts(accountIds),
    queryFn: () => client.call("mailbox.types", { accountIds: [...accountIds] }),
    enabled: loaded,
  });
}

export function useUnclassified(accountIds: readonly string[], loaded: boolean) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.unclassified(accountIds),
    queryFn: () => client.call("mailbox.unclassified", { accountIds: [...accountIds] }),
    enabled: loaded,
  });
}
