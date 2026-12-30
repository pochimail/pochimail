import type { WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { AccountEventKind } from "../policies/account-event.ts";
import type {
  ConnectionDismissalRepository,
  Dismissal,
} from "../ports/connection-dismissal-repository.ts";
import type { AccountMark, ConnectionMarkRepository } from "../ports/connection-mark-repository.ts";
import type { CompanyProof, ConnectionReads } from "../ports/connection-reads.ts";

export type DismissalRows = Map<string, Dismissal & { readonly workspaceId: string }>;
export type ProofSeed = CompanyProof & { readonly workspaceId: WorkspaceId };
export type MailSeed = Omit<ProofSeed, "kind"> & {
  readonly kind?: AccountEventKind | undefined;
  readonly opened?: boolean;
  readonly trashed?: boolean;
};

export function createInMemoryConnectionReads(rows: () => readonly MailSeed[]): ConnectionReads {
  const owned = (ws: string, accountIds: readonly string[]) =>
    rows().filter((row) => row.workspaceId === ws && accountIds.includes(row.accountId));
  return {
    proofs: async (ws, accountIds, q) =>
      ok(
        owned(ws, accountIds)
          .flatMap(({ workspaceId: _, kind, opened: __, trashed: ___, ...row }) =>
            kind !== undefined &&
            row.domain !== "" &&
            !q.exceptDomains.includes(row.domain) &&
            (q.domain === undefined || row.domain === q.domain)
              ? [{ ...row, kind }]
              : [],
          )
          .sort(
            (a, b) =>
              b.receivedAt.localeCompare(a.receivedAt) || a.messageId.localeCompare(b.messageId),
          ),
      ),
    summary: async (ws, accountIds, domain) => {
      const mail = owned(ws, accountIds).filter((row) => row.domain === domain && !row.trashed);
      return ok({
        emails: mail.length,
        opened: mail.filter((row) => row.opened).length,
        lastReceivedAt:
          mail
            .map((row) => row.receivedAt)
            .sort()
            .at(-1) ?? null,
      });
    },
    lastEmails: async (ws, accountIds, domains) => {
      const last = new Map<string, string>();
      for (const { domain, receivedAt } of owned(ws, accountIds))
        if (domains.includes(domain) && receivedAt > (last.get(domain) ?? ""))
          last.set(domain, receivedAt);
      return ok(last);
    },
  };
}

export type MarkRows = Map<string, AccountMark & { readonly workspaceId: string }>;

export function createInMemoryConnectionMarks(rows: () => MarkRows): ConnectionMarkRepository {
  return {
    list: async (ws, accountIds) =>
      ok(
        [...rows().values()]
          .filter((r) => r.workspaceId === ws && accountIds.includes(r.accountId))
          .map(({ workspaceId: _, ...mark }) => mark)
          .sort((a, b) => keyOf("", a).localeCompare(keyOf("", b))),
      ),
    set: async (ws, { accountId, domain, mark }) => {
      const key = keyOf(ws, { accountId, domain });
      if (mark === null) rows().delete(key);
      else rows().set(key, { workspaceId: ws, accountId, domain, mark });
      return ok(undefined);
    },
  };
}

const keyOf = (ws: string, { accountId, domain }: Dismissal) => [ws, accountId, domain].join("/");

export function createInMemoryConnectionDismissals(
  rows: () => DismissalRows,
): ConnectionDismissalRepository {
  return {
    list: async (ws, accountIds) =>
      ok(
        [...rows().values()]
          .filter((r) => r.workspaceId === ws && accountIds.includes(r.accountId))
          .map(({ accountId, domain }) => ({ accountId, domain }))
          .sort((a, b) => keyOf("", a).localeCompare(keyOf("", b))),
      ),
    add: async (ws, dismissal) => {
      rows().set(keyOf(ws, dismissal), { ...dismissal, workspaceId: ws });
      return ok(undefined);
    },
    remove: async (ws, dismissal) => {
      rows().delete(keyOf(ws, dismissal));
      return ok(undefined);
    },
  };
}
