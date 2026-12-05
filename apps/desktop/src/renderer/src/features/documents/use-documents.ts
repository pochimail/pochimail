import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { InputOf } from "#shared/ipc/contract.ts";
import { queryKeys } from "../../lib/query/keys.ts";
import { useIndexSenders } from "../../lib/use-index-senders.ts";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";

export type SaveAnswer =
  | {
      readonly status: "done";
      readonly saved: number;
      readonly alreadySaved: number;
      readonly failed: number;
    }
  | { readonly status: "no-folder" | "failed" | "busy" };

/** Saves go after go, each starting after the documents the last one tried, so each document is tried once. */
async function saveEverything(
  client: RpcClient,
  accountIds: readonly string[],
): Promise<SaveAnswer> {
  const total = { saved: 0, alreadySaved: 0, failed: 0 };
  let after: InputOf<"documents.save">["after"];
  for (;;) {
    const batch = await client.call("documents.save", { accountIds: [...accountIds], after });
    if (batch.status !== "done")
      return total.saved + total.alreadySaved > 0 ? { status: "done", ...total } : batch;
    total.saved += batch.saved;
    total.alreadySaved += batch.alreadySaved;
    total.failed += batch.failed;
    if (batch.next === null) return { status: "done", ...total };
    after = batch.next;
  }
}

/** Batches of reading between two refreshes of the counts, so kinds appear while a large mailbox is read. */
const REFRESH_EVERY = 5;

/** Reads the attachments of mail that has documents, a batch at a time until none is left, refreshing the counts as it goes. */
async function readDocuments(
  client: RpcClient,
  accountIds: readonly string[],
  refresh: () => Promise<void>,
  stopped: () => boolean,
) {
  let indexed = 0;
  let batches = 0;
  for (const accountId of accountIds)
    for (let more = true; more && !stopped(); ) {
      const batch = await client.call("documents.index", { accountId });
      indexed += batch.indexed;
      more = batch.more;
      batches += 1;
      if (more && batches % REFRESH_EVERY === 0) await refresh();
    }
  if (!stopped() && indexed > 0) await refresh();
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
    mutationFn: (kind: DocumentKind | null) => client.call("documents.chooseFolder", { kind }),
    onSettled: refresh,
  });
  const save = useMutation({
    mutationFn: () => saveEverything(client, accountIds),
    onSettled: refresh,
  });

  useIndexSenders(accountIds, key);
  useQuery({
    queryKey: queryKeys.documentsRead(accountIds),
    enabled: accountIds.length > 0,
    staleTime: 0,
    queryFn: ({ signal }) => readDocuments(client, accountIds, refresh, () => signal.aborted),
  });

  return { kinds, chooseFolder, save, noAccount: loaded && accountIds.length === 0 };
}
