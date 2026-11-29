import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { ModelsStatus } from "#shared/models-status.ts";
import { queryKeys } from "./query/keys.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** The status of the models, kept fresh by the worker's `ModelsStatusChanged` event. */
export function useModelsStatus(): ModelsStatus | undefined {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  useEffect(
    () =>
      client.subscribe("app.events", undefined, (event) => {
        if (event.type === "ModelsStatusChanged")
          void queryClient.invalidateQueries({ queryKey: queryKeys.modelsStatus() });
      }),
    [client, queryClient],
  );
  return useQuery({
    queryKey: queryKeys.modelsStatus(),
    queryFn: () => client.call("models.status"),
  }).data;
}
