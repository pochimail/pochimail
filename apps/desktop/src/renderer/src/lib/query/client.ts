import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { RpcError } from "#shared/ipc/protocol.ts";

const SLOW_WORKER_RETRIES = 6;
const MAX_RETRY_DELAY_MS = 8000;

export const createAppQueryClient = (): QueryClient =>
  new QueryClient({
    queryCache: new QueryCache({ onError: (error) => logFailure("query", error) }),
    mutationCache: new MutationCache({ onError: (error) => logFailure("mutation", error) }),
    defaultOptions: {
      queries: {
        networkMode: "always",
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: (failures, error) =>
          error instanceof RpcError && error.code === "TIMEOUT" && failures < SLOW_WORKER_RETRIES,
        retryDelay: (failures) => Math.min(1000 * 2 ** failures, MAX_RETRY_DELAY_MS),
        staleTime: Number.POSITIVE_INFINITY,
      },
    },
  });
