import type { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { ConnectionUnitOfWork } from "@pochimail/mailbox/ports/connection-unit-of-work";
import { DismissConnection } from "@pochimail/mailbox/use-cases/dismiss-connection";
import { GetConnectionHistory } from "@pochimail/mailbox/use-cases/get-connection-history";
import { ListConnections } from "@pochimail/mailbox/use-cases/list-connections";
import { MarkConnection } from "@pochimail/mailbox/use-cases/mark-connection";
import { RestoreConnection } from "@pochimail/mailbox/use-cases/restore-connection";
import { RestoreConnectionMarks } from "@pochimail/mailbox/use-cases/restore-connection-marks";
import type { Handlers } from "#shared/ipc/server.ts";

export function createConnectionsProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: ConnectionUnitOfWork;
  readonly clock: Clock;
  readonly listAccounts: ListAccounts;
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
  return {
    "connections.list": async ({ accountId, ...q }) => {
      const page = await list.execute(deps.workspaceId, ...(await scope(accountId)), {
        ...q,
        now: deps.clock.now(),
      });
      if (!page.ok) throw page.error;
      return {
        counts: page.value.counts,
        closed: page.value.closed,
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
    "connections.history": async ({ accountId, domain }) => {
      const [accountIds] = await scope(accountId);
      const found = await history.execute(deps.workspaceId, accountIds, domain);
      if (!found.ok) throw found.error;
      return {
        proofs: found.value.map(({ kind, accountId, messageId, receivedAt }) => ({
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
