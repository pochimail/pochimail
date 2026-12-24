import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";
import { holdSenderFill, SENDER_FILL } from "#renderer/lib/sender-fill.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function useSendersReady(onSettled: () => void) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  useEffect(() => holdSenderFill(client, queryClient), [client, queryClient]);
  const preparing = useIsFetching({ queryKey: SENDER_FILL }) > 0;
  const settle = useEffectEvent(onSettled);
  useEffect(() => {
    const isFilling = () => queryClient.isFetching({ queryKey: SENDER_FILL }) > 0;
    let filling = isFilling();
    return queryClient.getQueryCache().subscribe(() => {
      const now = isFilling();
      if (filling && !now) settle();
      filling = now;
    });
  }, [queryClient]);
  return { preparing };
}
