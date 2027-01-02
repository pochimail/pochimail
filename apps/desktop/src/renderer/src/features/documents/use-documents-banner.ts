import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInterruption, withInterruption } from "#renderer/lib/page-state.ts";
import { pochiState, saysText } from "./documents-copy.ts";
import { type Action, loadStatus, pochiSays, summaryOf } from "./documents-view.ts";
import type { useDocuments } from "./use-documents.ts";

/** What the banner says and offers, and whether a save or a folder change is under way. */
export function useDocumentsBanner(documents: ReturnType<typeof useDocuments>, onSave: () => void) {
  const t = useT();
  const found = documents.kinds.data;
  const status = loadStatus(documents.kinds.isError);
  const summary = found === undefined ? undefined : summaryOf(found);
  const pochi = pochiSays({
    status,
    found,
    answer: documents.lastSave,
    folderFailed: documents.chooseFolder.isError,
    reading: documents.scanning,
    readFailed: documents.reading.failed,
  });
  const busy =
    documents.save.isPending || documents.chooseFolder.isPending || documents.hide.isPending;
  const handlers: Record<Exclude<Action, "none">, () => void> = {
    save: onSave,
    "choose-folder": () => documents.chooseFolder.mutate(null),
    "choose-again": () =>
      documents.chooseFolder.mutate(documents.kinds.data?.unreachable?.kind ?? null),
    retry: () => {
      documents.reading.retry();
      void documents.kinds.refetch();
    },
    "retry-save": documents.retrySave,
  };
  const own = pochiState(pochi, { unsaved: summary?.unsaved ?? 0, busy, handlers }, t);
  const interrupted = useInterruption(documents.accountIds);
  const says = pochi.says.kind === "error" ? own : (withInterruption(own, interrupted) ?? own);
  return { says, problem: saysText(t, pochi.says), busy };
}
