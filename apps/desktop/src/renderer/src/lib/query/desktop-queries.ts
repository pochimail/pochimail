import { queryOptions } from "@tanstack/react-query";
import type { StorageStatus } from "#shared/storage-calls.ts";
import type { UpdateState } from "#shared/update-calls.ts";
import { queryKeys } from "./keys.ts";

export const storageStatusQuery = (storage: { readonly status: () => Promise<StorageStatus> }) =>
  queryOptions({
    queryKey: queryKeys.storageStatus(),
    queryFn: () => storage.status(),
  });

export const updateStateQuery = (updates: { readonly state: () => Promise<UpdateState> } | null) =>
  queryOptions({
    queryKey: queryKeys.updateState(),
    enabled: updates !== null,
    staleTime: 0,
    queryFn: () => updates?.state() ?? null,
  });
