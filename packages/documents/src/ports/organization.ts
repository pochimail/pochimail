import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { DocumentFolders } from "../model/folders.ts";
import type { DocumentLayout } from "../model/layout.ts";

export interface Organization {
  layout(ws: WorkspaceId): Promise<DocumentLayout>;
  folders(ws: WorkspaceId): Promise<DocumentFolders>;
  accountFolder(accountId: AccountId): Promise<string>;
}
