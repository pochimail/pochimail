import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { DigestStateReader } from "../ports/digest-state-repository.ts";

export class GetLastCheck {
  constructor(private readonly deps: { readonly digestState: Pick<DigestStateReader, "get"> }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
  ): AsyncResult<string | null, StorageError> {
    let latest: string | null = null;
    for (const accountId of accountIds) {
      const at = await this.deps.digestState.get(workspaceId, accountId);
      if (!at.ok) return at;
      if (at.value !== null && (latest === null || at.value > latest)) latest = at.value;
    }
    return ok(latest);
  }
}
