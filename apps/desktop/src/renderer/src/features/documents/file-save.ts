import { createContext, use } from "react";
import type { DocumentRow } from "./documents-view.ts";
import type { useDocuments } from "./use-documents.ts";

export type SaveState = {
  readonly saving: boolean;
  readonly blocked: boolean;
  /** Why the last save of this file did not happen. */
  readonly problem: string | undefined;
  readonly onSave: () => void;
};

/** How each listed file is saved, for its row and its panel. */
export const FileSaves = createContext<((file: DocumentRow) => SaveState) | undefined>(undefined);

export function useFileSave(file: DocumentRow): SaveState {
  const saveOf = use(FileSaves);
  if (saveOf === undefined) throw new Error("No FileSaves above this file");
  return saveOf(file);
}

export function fileSavesOf(
  { save, lastSave }: Pick<ReturnType<typeof useDocuments>, "save" | "lastSave">,
  page: {
    readonly blocked: boolean;
    /** What the banner says, which is the problem of the file just sent and still not saved. */
    readonly problem: string;
  },
) {
  return (file: DocumentRow): SaveState => {
    const sent = save.variables?.fileId === file.id;
    return {
      saving: save.isPending && sent,
      blocked: page.blocked,
      problem: sent && lastSave && !file.saved ? page.problem : undefined,
      onSave: () => save.mutate({ accountIds: [file.accountId], fileId: file.id }),
    };
  };
}
