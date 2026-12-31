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

const plain = (text: string) => text.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, "");

export interface ConnectionPage {
  readonly counts: Readonly<Record<ConnectionKind, number>>;
  readonly closed: number;
  /** How many of the listed kind carry each mark the list can be narrowed to. */
  readonly marked: Readonly<Record<"change" | "close", number>>;
  readonly connections: readonly ShelvedConnection[];
  /** Whether a further page follows this one. */
  readonly more: boolean;
}

export interface ConnectionPageQuery {
  readonly kind: ConnectionKind;
  readonly closed: boolean;
  readonly mark?: "change" | "close";
  /** Part of a company's domain; spaces and punctuation do not count. */
  readonly search?: string;
  /** Companies with newsletters never opened; they lead the list. */
  readonly unopened?: ReadonlySet<string>;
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
    const { connections, connectionMarks } = this.deps.uow.reads;
    const marks = await connectionMarks.list(workspaceId, accountIds);
    if (!marks.ok) return marks;
    const markOf = (domain: string) =>
      CONNECTION_MARKS.findLast((mark) =>
        marks.value.some((m) => m.domain === domain && m.mark === mark),
      ) ?? null;
    const ofKind = found.value
      .filter((each) => each.kind === q.kind)
      .map((each) => ({ ...each, mark: markOf(each.domain) }));
    const visible = ofKind.filter((each) => q.closed || !each.closed);
    const marked = {
      change: visible.filter((each) => each.mark === "change").length,
      close: visible.filter((each) => each.mark === "close").length,
    };
    // A mark no listed company has any more would leave nothing to show, and no way to pick it off.
    const mark = q.mark !== undefined && marked[q.mark] > 0 ? q.mark : undefined;
    const search = plain(q.search ?? "");
    const matching = ofKind.filter(
      (each) => (mark === undefined || each.mark === mark) && plain(each.domain).includes(search),
    );
    const shown = matching.filter((each) => q.closed || !each.closed);
    const last = await connections.lastEmails(
      workspaceId,
      accountIds,
      q.kind === "subscriptions" ? shown.map(({ domain }) => domain) : [],
    );
    if (!last.ok) return last;
    return ok({
      counts,
      closed: matching.filter((each) => each.closed).length,
      marked,
      connections: shown
        .map((each) => ({
          ...each,
          shelf:
            !each.closed && q.unopened?.has(each.domain)
              ? "unread"
              : shelfOf(each, last.value.get(each.domain) ?? "", q.now),
        }))
        .toSorted(byShelfThenNewest)
        .slice(q.offset, q.offset + CONNECTION_PAGE_SIZE),
      more: q.offset + CONNECTION_PAGE_SIZE < shown.length,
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
