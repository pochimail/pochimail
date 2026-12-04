import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { withFolder } from "@pochimail/documents/model/folders";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import { queryKeys } from "../../lib/query/keys.ts";
import { useIndexSenders } from "../../lib/use-index-senders.ts";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import { type Selection, saveBatches } from "./save-batches.ts";

/** Reads the attachments of mail that has documents, a batch at a time until none is left, refreshing the counts as it goes. */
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

/** The Documents screen's data: the counts per kind with their folders, the folder choice, the save, and the reading of emails not read yet. */
export function useDocuments() {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { accountIds, loaded } = useSelectedAccounts();
  const key = queryKeys.documentKinds(accountIds);
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.documents() });

  const kinds = useQuery({
    queryKey: key,
    enabled: loaded && accountIds.length > 0,
    queryFn: () => client.call("documents.kinds", { accountIds }),
  });
  const chooseFolder = useMutation({
    mutationFn: async (kind: DocumentKind | null) => {
      const { folder } = await client.call("documents.chooseFolder");
      const current = kinds.data?.folders;
      if (folder === null || current === undefined) return;
      await client.call("settings.update", { documentFolders: withFolder(current, kind, folder) });
    },
    onSettled: refresh,
  });
  const save = useMutation({
    mutationFn: (selection: Omit<Selection, "accountIds"> = {}) =>
      saveBatches(client, { accountIds, ...selection }),
    onSettled: refresh,
  });

  useIndexSenders(accountIds, key);
  useQuery({
    queryKey: queryKeys.documentsRead(accountIds),
    enabled: accountIds.length > 0,
    staleTime: 0,
    queryFn: ({ signal }) => readDocuments(client, accountIds, refresh, () => signal.aborted),
  });

  return { accountIds, kinds, chooseFolder, save, noAccount: loaded && accountIds.length === 0 };
}
