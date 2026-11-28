import type { FolderChoice } from "@pochimail/documents/use-cases/folder-choice";
import type { ListDocuments } from "@pochimail/documents/use-cases/list-documents";
import type { SaveDocuments } from "@pochimail/documents/use-cases/save-documents";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Handlers } from "../shared/ipc/server.ts";

export interface DocumentProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly list: ListDocuments;
  readonly save: SaveDocuments;
  readonly folder: FolderChoice;
  /** Main shows the folder dialog and answers the folder, or null when the person cancelled. */
  readonly chooseFolder: () => Promise<string | null>;
}

type Procedures = Pick<
  Handlers["procedures"],
  "documents.list" | "documents.chooseFolder" | "documents.save"
>;

/**
 * The Documents screen's procedures (#272). Names are read from the provider on each call and go back in the
 * answer only: nothing here writes one to storage or to a log (ADR 0014).
 */
export const createDocumentProcedures = (deps: DocumentProcedureDeps): Procedures => {
  const { workspaceId } = deps;
  const live = () => new AbortController().signal;
  return {
    "documents.list": async ({ accountIds, offset }) => {
      const ids = accountIds.map((id) => AccountId(id));
      const valid = ids.flatMap((id) => (id.ok ? [id.value] : []));
      const page = await deps.list.execute(
        workspaceId,
        { accountIds: valid, offset: offset ?? 0 },
        live(),
      );
      if (!page.ok) {
        return page.error.code === "provider.offline"
          ? { status: "offline" as const }
          : { status: "failed" as const };
      }
      const folder = await deps.folder.current(workspaceId);
      return {
        status: "ok" as const,
        items: page.value.items.map((item) => ({ ...item })),
        nextOffset: page.value.nextOffset,
        folder: folder.ok ? folder.value : null,
      };
    },
    "documents.chooseFolder": async () => {
      const folder = await deps.chooseFolder();
      if (folder !== null) deps.folder.choose(workspaceId, folder);
      return { folder };
    },
    "documents.save": async ({ items }) => {
      const parsed = items.flatMap((item) => {
        const accountId = AccountId(item.accountId);
        return accountId.ok ? [{ accountId: accountId.value, id: item.id }] : [];
      });
      const outcome = await deps.save.execute(workspaceId, parsed, live());
      if (outcome.ok) return { status: "done" as const, ...outcome.value };
      return outcome.error.code === "domain.invalid_state"
        ? { status: "no-folder" as const }
        : { status: "failed" as const };
    },
  };
};
