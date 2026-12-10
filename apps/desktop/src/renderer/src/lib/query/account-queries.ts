import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./keys.ts";

const mentions = (key: readonly unknown[], accountId: string): boolean =>
  JSON.stringify(key).includes(JSON.stringify(accountId));

const ACCOUNT_DEPENDENT = [
  queryKeys.accounts(),
  ["overview"],
  ["review"],
  ["mailbox"],
  ["scan"],
  queryKeys.digest(),
] as const;

export const dropAccountQueries = (queryClient: QueryClient, accountId: string): void => {
  queryClient.removeQueries({ predicate: (query) => mentions(query.queryKey, accountId) });
  for (const queryKey of ACCOUNT_DEPENDENT) void queryClient.invalidateQueries({ queryKey });
};
