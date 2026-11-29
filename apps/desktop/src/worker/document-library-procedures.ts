import type { CatalogFilter } from "@pochimail/documents/ports/attachment-catalog";
import type { IndexAttachments } from "@pochimail/documents/use-cases/index-attachments";
import type { ListDocumentFiles } from "@pochimail/documents/use-cases/list-document-files";
import type { ListDocumentGroups } from "@pochimail/documents/use-cases/list-document-groups";
import type { ListDuplicates } from "@pochimail/documents/use-cases/list-duplicates";
import type { TidyDocuments } from "@pochimail/documents/use-cases/tidy-documents";
import {
  AccountId,
  type AccountId as AccountIdType,
  type MessageId,
  type WorkspaceId,
} from "@pochimail/kernel/ids";
import type { Handlers } from "../shared/ipc/server.ts";

type Procedures = Pick<
  Handlers["procedures"],
  | "documents.files"
  | "documents.groups"
  | "documents.duplicates"
  | "documents.index"
  | "documents.tidy"
>;

export interface LibraryDeps {
  readonly workspaceId: WorkspaceId;
  readonly files: ListDocumentFiles;
  readonly groups: ListDocumentGroups;
  readonly duplicates: ListDuplicates;
  readonly index: IndexAttachments;
  readonly tidy: TidyDocuments;
  /** Logs a finished Tidy as an action so Activity lists it and Undo reverses it. */
  readonly recordTidy: (run: string, messageIds: readonly MessageId[]) => Promise<boolean>;
  readonly newRun: () => string;
}

const accountIdsOf = (raw: readonly string[]): AccountIdType[] =>
  raw.flatMap((id) => {
    const parsed = AccountId(id);
    return parsed.ok ? [parsed.value] : [];
  });

const filterOf = (input: {
  accountIds: readonly string[];
  domain?: string | undefined;
  datePrefix?: string | undefined;
}): CatalogFilter => ({
  accountIds: accountIdsOf(input.accountIds),
  ...(input.domain === undefined ? {} : { domain: input.domain }),
  ...(input.datePrefix === undefined ? {} : { datePrefix: input.datePrefix }),
});

/**
 * Documents grouped, listed, de-duplicated and tidied (#365). Reads come from the store and, for names, live from
 * the provider; nothing here keeps a file name (ADR 0014).
 */
export function createDocumentLibraryProcedures(deps: LibraryDeps): Procedures {
  const { workspaceId } = deps;
  const live = () => new AbortController().signal;
  return {
    "documents.files": async (input) => {
      const page = await deps.files.execute(
        workspaceId,
        {
          filter: filterOf(input),
          offset: input.offset ?? 0,
          ...(input.kind === undefined ? {} : { kind: input.kind }),
        },
        live(),
      );
      if (!page.ok) throw page.error;
      return {
        nextOffset: page.value.nextOffset,
        files: page.value.files.map((file) => ({ ...file, versions: [...file.versions] })),
      };
    },
    "documents.groups": async (input) => {
      const groups = await deps.groups.execute(workspaceId, input.by, filterOf(input));
      if (!groups.ok) throw groups.error;
      return { groups: [...groups.value] };
    },
    "documents.duplicates": async ({ accountIds, offset }) => {
      const found = await deps.duplicates.execute(workspaceId, accountIdsOf(accountIds), {
        offset: offset ?? 0,
        limit: 50,
      });
      if (!found.ok) throw found.error;
      return { duplicates: [...found.value] };
    },
    "documents.index": async ({ accountId }) => {
      const id = AccountId(accountId);
      if (!id.ok) return { indexed: 0, more: false };
      const done = await deps.index.execute(workspaceId, id.value, live());
      return done.ok ? done.value : { indexed: 0, more: false };
    },
    "documents.tidy": async () => {
      const run = deps.newRun();
      const moved = await deps.tidy.execute(workspaceId, run, live());
      if (!moved.ok)
        return moved.error.code === "domain.invalid_state"
          ? { status: "no-folder" as const }
          : { status: "failed" as const };
      const logged = await deps.recordTidy(run, moved.value.messageIds);
      return logged
        ? { status: "done" as const, moved: moved.value.moved }
        : { status: "failed" as const };
    },
  };
}
