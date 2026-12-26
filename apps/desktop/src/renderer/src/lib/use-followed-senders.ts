import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryKeys, queryRoots } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";

export type FollowedSender = OutputOf<"cleanup.followedSenders">["senders"][number];

export type Followed = ReturnType<typeof useFollowedSenders>;

export function useFollowedSenders(accountId: string | undefined) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const followed = useQuery({
    queryKey: queryKeys.followedSenders(accountId),
    queryFn: () =>
      client.call(
        "cleanup.followedSenders",
        accountId === undefined ? {} : { accountIds: [accountId] },
      ),
  });
  const stop = useMutation({
    mutationFn: ({ accountId, senderHash }: FollowedSender) =>
      client.call("cleanup.stopSender", { accountId, senderHash }),
    onSuccess: (_, { domain }) => toast(t("activity.senders.stopped", { sender: domain })),
    onError: (error) => {
      logFailure("cleanup.stopSender", error);
      toast.error(t("activity.senders.stopFailed"));
    },
    onSettled: () =>
      Promise.all(
        [queryRoots.activity, queryRoots.overview].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
  return {
    senders: followed.data?.senders ?? [],
    busy: stop.isPending,
    stopped: stop.isSuccess,
    stop: stop.mutate,
  };
}
