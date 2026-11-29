import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { queryKeys } from "../../lib/query/keys.ts";
import { useIndexSenders } from "../../lib/use-index-senders.ts";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import { type DocumentItem, itemKey } from "./document-rows.tsx";

export type SaveAnswer = OutputOf<"documents.save">;

/** The Documents screen's data: the paged senders, the folder choice, the selection and the save. Names stay in this cache only (ADR 0014). */
export function useDocuments() {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { accountIds, loaded } = useSelectedAccounts();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [answer, setAnswer] = useState<SaveAnswer | undefined>();
  const key = queryKeys.documents(accountIds);

  const documents = useInfiniteQuery({
    queryKey: key,
    enabled: loaded && accountIds.length > 0,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => client.call("documents.list", { accountIds, offset: pageParam }),
    getNextPageParam: (last) => (last.status === "ok" ? (last.nextOffset ?? undefined) : undefined),
  });
  const chooseFolder = useMutation({
    mutationFn: () => client.call("documents.chooseFolder"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const save = useMutation({
    mutationFn: (items: readonly DocumentItem[]) =>
      client.call("documents.save", {
        senders: items.map(({ accountId, senderKey }) => ({ accountId, senderKey })),
      }),
    onSuccess: async (result) => {
      setAnswer(result);
      setSelected(new Set());
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });

  useIndexSenders(accountIds, key);
  const first = documents.data?.pages[0];
  const items =
    documents.data?.pages.flatMap((page) => (page.status === "ok" ? page.items : [])) ?? [];
  const toggle = (item: DocumentItem, checked: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(itemKey(item));
      else next.delete(itemKey(item));
      return next;
    });
  return {
    documents,
    first,
    items,
    folder: first?.status === "ok" ? first.folder : null,
    selected,
    toggle,
    chosen: items.filter((item) => selected.has(itemKey(item)) && !item.saved),
    chooseFolder,
    save,
    answer,
    noAccount: loaded && accountIds.length === 0,
  };
}
