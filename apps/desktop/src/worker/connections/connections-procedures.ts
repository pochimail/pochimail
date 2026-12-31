import type { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { SenderReads } from "@pochimail/cleanup/ports/mailbox-facts";
import type { AttachmentCatalog } from "@pochimail/documents/ports/attachment-catalog";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { ConnectionUnitOfWork } from "@pochimail/mailbox/ports/connection-unit-of-work";
import { DismissConnection } from "@pochimail/mailbox/use-cases/dismiss-connection";
import { GetConnectionHistory } from "@pochimail/mailbox/use-cases/get-connection-history";
import { ListConnections } from "@pochimail/mailbox/use-cases/list-connections";
import { MarkConnection } from "@pochimail/mailbox/use-cases/mark-connection";
import { RestoreConnection } from "@pochimail/mailbox/use-cases/restore-connection";
import { RestoreConnectionMarks } from "@pochimail/mailbox/use-cases/restore-connection-marks";
import { CONNECTION_COUNTS_MAX } from "#shared/ipc/connections-contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { createCompanyCounts } from "./company-counts.ts";

export function createConnectionsProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: ConnectionUnitOfWork & { readonly reads: { readonly mailboxFacts: SenderReads } };
  readonly clock: Clock;
  readonly listAccounts: ListAccounts;
  readonly catalog: Pick<AttachmentCatalog, "kinds" | "countsByDomain"> | undefined;
}): Handlers["procedures"] {
  const list = new ListConnections({ uow: deps.uow });
  const history = new GetConnectionHistory({ uow: deps.uow });
  const dismiss = new DismissConnection({ uow: deps.uow });
  const restore = new RestoreConnection({ uow: deps.uow });
  const mark = new MarkConnection({ uow: deps.uow });
  const restoreMarks = new RestoreConnectionMarks({ uow: deps.uow });
  const scope = async (accountId: string | undefined) => {
    const listed = await deps.listAccounts.execute(deps.workspaceId);
    if (!listed.ok) throw listed.error;
    return [
      listed.value.flatMap(({ id }) => (accountId === undefined || accountId === id ? [id] : [])),
      listed.value.map(({ address }) => address),
    ] as const;
  };
  const { unopenedBy, documentsBy, documentsFrom } = createCompanyCounts(deps);
  return {
    "connections.list": async ({ accountId, mark: only, search, unopened, ...q }) => {
      const [accountIds, ownAddresses] = await scope(accountId);
      const page = await list.execute(deps.workspaceId, accountIds, ownAddresses, {
        ...q,
        ...(only === undefined ? {} : { mark: only }),
        ...(search === undefined ? {} : { search }),
        unopened: new Set(unopened),
        now: deps.clock.now(),
      });
      if (!page.ok) throw page.error;
      return {
        counts: page.value.counts,
        closed: page.value.closed,
        marked: page.value.marked,
        more: page.value.more,
        connections: page.value.connections.map(({ domain, closed, shelf, mark, proof }) => ({
          domain,
          closed,
          shelf,
          mark,
          proof,
        })),
      };
    },
    "connections.mark": async ({ accountId, domain, mark: chosen }) => {
      const [accountIds] = await scope(accountId);
      const was = await mark.execute(deps.workspaceId, accountIds, domain, chosen);
      if (!was.ok) throw was.error;
      return { was: [...was.value] };
    },
    "connections.restoreMarks": async ({ domain, was }) => {
      const [known] = await scope(undefined);
      const restored = await restoreMarks.execute(
        deps.workspaceId,
        domain,
        was.flatMap(({ accountId, mark }) => {
          const id = known.find((each) => each === accountId);
          return id === undefined ? [] : [{ accountId: id, mark }];
        }),
      );
      if (!restored.ok) throw restored.error;
      return {};
    },
    "connections.counts": async ({ accountId }) => {
      const [accountIds] = await scope(accountId);
      const newsletters = await unopenedBy(accountIds);
      const documents = await documentsBy(accountIds);
      const domains = new Set([...newsletters.keys(), ...documents.keys()]);
      return {
        companies: [...domains].slice(0, CONNECTION_COUNTS_MAX).map((domain) => ({
          domain,
          newsletters: newsletters.get(domain) ?? 0,
          documents: documents.get(domain) ?? 0,
        })),
      };
    },
    "connections.history": async ({ accountId, domain }) => {
      const [accountIds] = await scope(accountId);
      const found = await history.execute(deps.workspaceId, accountIds, domain);
      if (!found.ok) throw found.error;
      return {
        summary: {
          ...found.value.mail,
          documents: await documentsFrom(accountIds, domain),
          unopenedNewsletters: (await unopenedBy(accountIds, domain)).get(domain) ?? 0,
        },
        proofs: found.value.proofs.map(({ kind, accountId, messageId, receivedAt }) => ({
          kind,
          accountId,
          messageId,
          receivedAt,
        })),
      };
    },
    "connections.dismiss": async ({ accountId, domain }) => {
      const [accountIds] = await scope(accountId);
      const dismissed = await dismiss.execute(deps.workspaceId, accountIds, domain);
      if (!dismissed.ok) throw dismissed.error;
      return { accountIds: [...dismissed.value] };
    },
    "connections.restore": async ({ domain, accountIds }) => {
      const [known] = await scope(undefined);
      const restored = await restore.execute(
        deps.workspaceId,
        known.filter((id) => accountIds.includes(id)),
        domain,
      );
      if (!restored.ok) throw restored.error;
      return {};
    },
  };
}
