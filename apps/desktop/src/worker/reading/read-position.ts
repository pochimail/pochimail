import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import { scanCursorCodec } from "@pochimail/workflows/jobs/scan-pipeline";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { FIRST_SCAN_DONE } from "@pochimail/workflows/use-cases/run-scan";

export interface ReadPosition {
  /** Waiting: nothing says how far back to read. Reading: the first read is not over. */
  readonly state: "waiting" | "reading" | "read";
  /** Where reading has got to, as the adapter saved it. */
  readonly cursor: SyncCursor | null;
}

export async function readPosition(
  deps: { readonly uow: WorkflowUnitOfWork; readonly workspaceId: WorkspaceId },
  accountId: AccountId,
): Promise<ReadPosition> {
  const { cursors } = deps.uow.reads;
  const saved = await cursors.get(deps.workspaceId, accountId, scanCursorCodec.scope);
  if (!saved.ok) throw saved.error;
  const done = await cursors.get(deps.workspaceId, accountId, FIRST_SCAN_DONE.scope);
  if (!done.ok) throw done.error;
  const cursor = scanCursorCodec.decode(saved.value);
  if (done.value !== null) return { state: "read", cursor };
  return { state: saved.value === null ? "waiting" : "reading", cursor };
}

/** Saving where to read from is what says the user chose, even if no page is ever read. */
export async function saveChoice(
  deps: { readonly uow: WorkflowUnitOfWork; readonly workspaceId: WorkspaceId },
  accountId: AccountId,
  cursor: SyncCursor,
): Promise<void> {
  const saved = await deps.uow.run((tx) =>
    tx.repositories.cursors.set(deps.workspaceId, accountId, scanCursorCodec.encode(cursor)),
  );
  if (!saved.ok) throw saved.error;
}
