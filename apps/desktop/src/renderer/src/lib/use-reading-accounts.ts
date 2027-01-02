import { useQuery } from "@tanstack/react-query";
import { accountsQuery } from "./query/account-queries.ts";
import { readingAccountsQuery } from "./query/reading-queries.ts";
import { useWorkerClient } from "./worker-context.tsx";

/** How far each connected account is read; undefined until the worker has said. */
export function useReadingAccounts() {
  const client = useWorkerClient();
  const accounts = useQuery(accountsQuery(client));
  const ids = accounts.data?.map((account) => account.id) ?? [];
  return useQuery(readingAccountsQuery(client, ids)).data;
}
