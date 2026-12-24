import { useQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { accountsQuery } from "./query/account-queries.ts";
import { useWorkerClient } from "./worker-context.tsx";

export function useSelectedAccounts() {
  const client = useWorkerClient();
  const { account } = useSearch({ strict: false });
  const accounts = useQuery(accountsQuery(client));
  const list = accounts.data ?? [];
  const selected = list.some((a) => a.id === account) ? (account ?? null) : null;
  const accountIds = selected === null ? list.map((a) => a.id) : [selected];
  return { accounts, list, selected, accountIds, loaded: accounts.isSuccess };
}
