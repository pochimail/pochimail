import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";

async function readDocuments(
  client: RpcClient,
  accountIds: readonly string[],
  refresh: () => Promise<void>,
  stopped: () => boolean,
) {
  for (const accountId of accountIds)
    for (let more = true; more && !stopped(); ) {
      const batch = await client.call("documents.index", { accountId });
      more = batch.more;
      if (batch.indexed > 0 && !stopped()) await refresh();
    }
}

export function useDocumentReading(
  accountIds: readonly string[],
  refresh: () => Promise<void>,
): void {
  const client = useWorkerClient();
  const { mutate } = useMutation({
    mutationFn: (signal: AbortSignal) =>
      readDocuments(client, accountIds, refresh, () => signal.aborted),
    onError: (error) => console.error("[documents.index]", error),
  });
  const key = accountIds.join("\u0000");
  useEffect(() => {
    const controller = new AbortController();
    if (key !== "") mutate(controller.signal);
    return () => controller.abort();
  }, [key, mutate]);
}
