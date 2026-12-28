import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { ServiceLevel } from "../policies/service-level.ts";
import type { CleanupTransaction } from "../ports/unit-of-work.ts";

export interface ServiceChange {
  readonly level?: ServiceLevel | null | undefined;
  readonly pinned?: boolean | undefined;
}

export type AccountServiceChange = ServiceChange & { readonly accountId: AccountId };

// Applies each account's change to its stored choice and answers the values it replaced.
export async function changeServiceChoices(
  tx: CleanupTransaction,
  workspaceId: WorkspaceId,
  domain: string,
  changes: readonly AccountServiceChange[],
): AsyncResult<readonly AccountServiceChange[], StorageError> {
  const { serviceChoices } = tx.repositories;
  const stored = await serviceChoices.list(
    workspaceId,
    changes.map(({ accountId }) => accountId),
  );
  if (!stored.ok) return stored;
  const was: AccountServiceChange[] = [];
  for (const { accountId, level, pinned } of changes) {
    const before = stored.value.find((c) => c.accountId === accountId && c.domain === domain) ?? {
      level: null,
      pinned: false,
    };
    const next = {
      accountId,
      domain,
      level: level === undefined ? before.level : level,
      pinned: pinned ?? before.pinned,
    };
    const saved =
      next.level === null && !next.pinned
        ? await serviceChoices.remove(workspaceId, accountId, domain)
        : await serviceChoices.save(workspaceId, next);
    if (!saved.ok) return saved;
    was.push({
      accountId,
      ...(level !== undefined && { level: before.level }),
      ...(pinned !== undefined && { pinned: before.pinned }),
    });
  }
  return ok(was);
}
