import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "./query/keys.ts";
import { useWorkerClient } from "./worker-context.tsx";

export function useTopics(accountIds: readonly string[], enabled: boolean) {
  const client = useWorkerClient();
  return useQuery({
    queryKey: queryKeys.topicCounts(accountIds),
    queryFn: () => client.call("mailbox.topics", { accountIds: [...accountIds] }),
    enabled,
  });
}
