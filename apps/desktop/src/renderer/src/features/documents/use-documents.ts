import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { otherTypesQuery } from "#renderer/lib/query/document-queries.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useScanStatus } from "#renderer/lib/scan-status.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { SaveAnswer } from "./documents-view.ts";
import { type Selection, saveBatches } from "./save-batches.ts";

async function readDocuments(
  client: RpcClient,
  accountIds: readonly string[],
  refresh: () => Promise<void>,
  stopped: () => boolean,
) {
  let indexed = 0;
  for (const accountId of accountIds)
    for (let more = true; more && !stopped(); ) {
      const batch = await client.call("documents.index", { accountId });
      indexed += batch.indexed;
      more = batch.more;
      if (batch.indexed > 0 && !stopped()) await refresh();
    }
  return indexed;
}

export function useDocuments() {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { accountIds, list, loaded } = useSelectedAccounts();
  const providers = new Set(
    list.filter((account) => accountIds.includes(account.id)).map((account) => account.provider),
  );
  const key = queryKeys.documentKinds(accountIds);
  const scanning = useScanStatus(accountIds).active;
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.documents() });

  const kinds = useQuery({
    queryKey: key,
    enabled: loaded && accountIds.length > 0,
    queryFn: () => client.call("documents.kinds", { accountIds }),
  });
  const chooseFolder = useMutation({
    mutationFn: (kind: DocumentKind | null) => client.call("documents.chooseFolder", { kind }),
    onSettled: refresh,
  });
  const otherTypes = useQuery(otherTypesQuery(client, accountIds));
  const hide = useMutation({
    mutationFn: () => client.call("documents.hideSmallPictures", { accountIds }),
    onSettled: refresh,
  });
  const show = useMutation({
    mutationFn: (at: string) => client.call("documents.showHidden", { accountIds, at }),
    onSettled: refresh,
  });
  const [countsAfterSave, setCountsAfterSave] = useState<number>();
  const save = useMutation({
    mutationFn: (selection: Omit<Selection, "accountIds"> = {}) =>
      saveBatches(client, { accountIds, ...selection }),
    onSettled: async () => {
      await refresh();
      setCountsAfterSave(queryClient.getQueryState(key)?.dataUpdatedAt);
    },
  });
  const answered = countsAfterSave === kinds.dataUpdatedAt && !save.isIdle && !save.isPending;
  const answer: SaveAnswer | undefined = save.isError ? { status: "failed" } : save.data;
  const lastSave = answered ? answer : undefined;

  useQuery({
    queryKey: queryKeys.documentsRead(accountIds),
    enabled: accountIds.length > 0,
    staleTime: 0,
    queryFn: ({ signal }) => readDocuments(client, accountIds, refresh, () => signal.aborted),
  });

  return {
    accountIds,
    scanning,
    provider: providers.size === 1 ? [...providers][0] : undefined,
    kinds,
    chooseFolder,
    otherTypes,
    hide,
    show,
    save,
    lastSave,
    retrySave: () => save.mutate(save.variables ?? {}),
    noAccount: loaded && accountIds.length === 0,
  };
}
