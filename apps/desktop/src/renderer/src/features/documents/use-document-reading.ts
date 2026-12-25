import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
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
  if (!stopped()) await refresh();
}

export function useDocumentReading(
  accountIds: readonly string[],
  refresh: () => Promise<void>,
  scanning: boolean,
) {
  const client = useWorkerClient();
  const [attempt, setAttempt] = useState(0);
  const { mutate, isError } = useMutation({
    mutationFn: (signal: AbortSignal) =>
      readDocuments(client, accountIds, refresh, () => signal.aborted),
  });
  const key = accountIds.join("\u0000");
  // biome-ignore lint/correctness/useExhaustiveDependencies: a finished scan and a retry read again.
  useEffect(() => {
    const controller = new AbortController();
    if (key !== "") mutate(controller.signal);
    return () => controller.abort();
  }, [key, scanning, attempt, mutate]);
  return { failed: isError, retry: () => setAttempt((last) => last + 1) };
}
