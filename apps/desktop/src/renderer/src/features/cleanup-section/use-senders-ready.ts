import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";
import { holdSenderFill, SENDER_FILL } from "#renderer/lib/sender-fill.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function useSendersReady(onSettled: () => void) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  useEffect(() => holdSenderFill(client, queryClient), [client, queryClient]);
  const preparing = useIsFetching({ queryKey: SENDER_FILL }) > 0;
  const settle = useEffectEvent(onSettled);
  const [preparingAtMount] = useState(preparing);
  useEffect(() => {
    let filling = preparingAtMount;
    const check = () => {
      const now = queryClient.isFetching({ queryKey: SENDER_FILL }) > 0;
      if (filling && !now) settle();
      filling = now;
    };
    check();
    return queryClient.getQueryCache().subscribe(check);
  }, [queryClient, preparingAtMount]);
  return { preparing };
}
