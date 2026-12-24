import { queryOptions } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "./keys.ts";

export const settingsQuery = (client: RpcClient) =>
  queryOptions({
    queryKey: queryKeys.settings(),
    queryFn: () => client.call("settings.get"),
  });

export const modelsStatusQuery = (client: RpcClient) =>
  queryOptions({
    queryKey: queryKeys.modelsStatus(),
    queryFn: () => client.call("models.status"),
  });
