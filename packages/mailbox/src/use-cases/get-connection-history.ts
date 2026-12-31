import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Proof } from "../policies/connections.ts";
import type { MailSummary } from "../ports/connection-reads.ts";
import type { ConnectionUnitOfWork } from "../ports/connection-unit-of-work.ts";

export const CONNECTION_HISTORY_MAX = 500;

export class GetConnectionHistory {
  constructor(private readonly deps: { readonly uow: ConnectionUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    domain: string,
  ): AsyncResult<{ readonly proofs: readonly Proof[]; readonly mail: MailSummary }, StorageError> {
    const { connections } = this.deps.uow.reads;
    const found = await connections.proofs(workspaceId, accountIds, { exceptDomains: [], domain });
    if (!found.ok) return found;
    const mail = await connections.summary(workspaceId, accountIds, domain);
    if (!mail.ok) return mail;
    return ok({ proofs: found.value.slice(0, CONNECTION_HISTORY_MAX), mail: mail.value });
  }
}
