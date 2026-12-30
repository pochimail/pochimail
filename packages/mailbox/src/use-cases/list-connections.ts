import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import { FREE_MAIL_HOSTS } from "@pochimail/kernel/free-mail";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import {
  byShelfThenNewest,
  CONNECTION_KINDS,
  CONNECTION_MARKS,
  type Connection,
  type ConnectionKind,
  type ConnectionMark,
  connectionOf,
  shelfOf,
} from "../policies/connections.ts";
import type { CompanyProof } from "../ports/connection-reads.ts";
import type { ConnectionUnitOfWork } from "../ports/connection-unit-of-work.ts";

export const CONNECTION_PAGE_SIZE = 60;

const domainsOf = (address: string) => {
  const labels = address
    .slice(address.lastIndexOf("@") + 1)
    .toLowerCase()
    .split(".");
  return labels.slice(1).map((_, from) => labels.slice(from).join("."));
};

export type ShelvedConnection = Connection & {
  readonly shelf: string;
  readonly mark: ConnectionMark | null;
};

export interface ConnectionPage {
  readonly counts: Readonly<Record<ConnectionKind, number>>;
  readonly closed: number;
  readonly connections: readonly ShelvedConnection[];
}

export interface ConnectionPageQuery {
  readonly kind: ConnectionKind;
  readonly closed: boolean;
  readonly offset: number;
  readonly now: Date;
}

export class ListConnections {
  constructor(private readonly deps: { readonly uow: ConnectionUnitOfWork }) {}

  async execute(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    ownAddresses: readonly string[],
    q: ConnectionPageQuery,
  ): AsyncResult<ConnectionPage, StorageError> {
    const found = await this.companies(workspaceId, accountIds, ownAddresses);
    if (!found.ok) return found;
    const counts = Object.fromEntries(
      CONNECTION_KINDS.map((kind) => [
        kind,
        found.value.filter((each) => each.kind === kind).length,
      ]),
    ) as Record<ConnectionKind, number>;
    const ofKind = found.value.filter((each) => each.kind === q.kind);
    const shown = ofKind.filter((each) => q.closed || !each.closed);
    const { connections, connectionMarks } = this.deps.uow.reads;
    const last = await connections.lastEmails(
      workspaceId,
      accountIds,
      q.kind === "subscriptions" ? shown.map(({ domain }) => domain) : [],
    );
    if (!last.ok) return last;
    const marks = await connectionMarks.list(workspaceId, accountIds);
    if (!marks.ok) return marks;
    return ok({
      counts,
      closed: ofKind.filter((each) => each.closed).length,
      connections: shown
        .map((each) => ({
          ...each,
          shelf: shelfOf(each, last.value.get(each.domain) ?? "", q.now),
          mark:
            CONNECTION_MARKS.findLast((mark) =>
              marks.value.some((m) => m.domain === each.domain && m.mark === mark),
            ) ?? null,
        }))
        .toSorted(byShelfThenNewest)
        .slice(q.offset, q.offset + CONNECTION_PAGE_SIZE),
    });
  }

  private async companies(
    workspaceId: WorkspaceId,
    accountIds: readonly AccountId[],
    ownAddresses: readonly string[],
  ): AsyncResult<readonly Connection[], StorageError> {
    const { connections, connectionDismissals } = this.deps.uow.reads;
    const proofs = await connections.proofs(workspaceId, accountIds, {
      exceptDomains: [...FREE_MAIL_HOSTS, ...ownAddresses.flatMap(domainsOf)],
    });
    if (!proofs.ok) return proofs;
    const dismissed = await connectionDismissals.list(workspaceId, accountIds);
    if (!dismissed.ok) return dismissed;
    const gone = new Set(dismissed.value.map((each) => `${each.accountId} ${each.domain}`));
    const companies = new Map<string, CompanyProof[]>();
    for (const proof of proofs.value) {
      if (gone.has(`${proof.accountId} ${proof.domain}`)) continue;
      const company = companies.get(proof.domain);
      if (company === undefined) companies.set(proof.domain, [proof]);
      else company.push(proof);
    }
    return ok([...companies].flatMap(([domain, own]) => connectionOf(domain, own) ?? []));
  }
}
