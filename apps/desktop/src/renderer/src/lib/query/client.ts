import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";

export const createAppQueryClient = (): QueryClient =>
  new QueryClient({
    queryCache: new QueryCache({ onError: (error) => logFailure("query", error) }),
    mutationCache: new MutationCache({ onError: (error) => logFailure("mutation", error) }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: false,
        staleTime: Number.POSITIVE_INFINITY,
      },
    },
  });
