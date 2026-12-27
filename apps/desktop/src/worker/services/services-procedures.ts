import type { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { CleanupUnitOfWork } from "@pochimail/cleanup/ports/unit-of-work";
import { GetServiceOverview } from "@pochimail/cleanup/use-cases/get-service-overview";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Handlers } from "#shared/ipc/server.ts";

export function createServicesProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: CleanupUnitOfWork;
  readonly listAccounts: ListAccounts;
}): Handlers["procedures"] {
  const overview = new GetServiceOverview({ uow: deps.uow });
  return {
    "services.overview": async (input) => {
      const listed = await deps.listAccounts.execute(deps.workspaceId);
      if (!listed.ok) throw listed.error;
      const groups = await overview.execute(
        deps.workspaceId,
        listed.value.flatMap(({ id }) =>
          input.accountId === undefined || input.accountId === id ? [id] : [],
        ),
        listed.value.map(({ address }) => address),
      );
      if (!groups.ok) throw groups.error;
      return {
        groups: groups.value.map(({ level, count, samples }) => ({
          level,
          count,
          samples: samples.map(({ domain, newest }) => ({ domain, ...newest })),
        })),
      };
    },
  };
}
