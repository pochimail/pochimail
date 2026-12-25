import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { documentKindsQuery, otherTypesQuery } from "#renderer/lib/query/document-queries.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useScanStatus } from "#renderer/lib/scan-status.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { SaveAnswer } from "./documents-view.ts";
import { type Selection, saveBatches } from "./save-batches.ts";
import { useDocumentReading } from "./use-document-reading.ts";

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

  const kinds = useQuery(documentKindsQuery(client, accountIds));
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
    mutationFn: (selection: Partial<Selection> = {}) =>
      saveBatches(client, { accountIds, ...selection }),
    onSettled: async () => {
      await refresh();
      setCountsAfterSave(queryClient.getQueryState(key)?.dataUpdatedAt);
    },
  });
  const answered = countsAfterSave === kinds.dataUpdatedAt && !save.isIdle && !save.isPending;
  const answer: SaveAnswer | undefined = save.isError ? { status: "failed" } : save.data;
  const lastSave = answered ? answer : undefined;

  const reading = useDocumentReading(accountIds, refresh, scanning);

  return {
    accountIds,
    scanning,
    reading,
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
