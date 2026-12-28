import type { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { CleanupUnitOfWork } from "@pochimail/cleanup/ports/unit-of-work";
import { ChooseService } from "@pochimail/cleanup/use-cases/choose-service";
import { GetServiceOverview } from "@pochimail/cleanup/use-cases/get-service-overview";
import { ListServices } from "@pochimail/cleanup/use-cases/list-services";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Handlers } from "#shared/ipc/server.ts";

export function createServicesProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: CleanupUnitOfWork;
  readonly listAccounts: ListAccounts;
}): Handlers["procedures"] {
  const overview = new GetServiceOverview({ uow: deps.uow });
  const list = new ListServices({ uow: deps.uow });
  const choose = new ChooseService({ uow: deps.uow });
  // The accounts asked for, and every own address so none shows as a service.
  const scope = async (accountId: string | undefined) => {
    const listed = await deps.listAccounts.execute(deps.workspaceId);
    if (!listed.ok) throw listed.error;
    return [
      listed.value.flatMap(({ id }) => (accountId === undefined || accountId === id ? [id] : [])),
      listed.value.map(({ address }) => address),
    ] as const;
  };
  return {
    "services.overview": async (input) => {
      const groups = await overview.execute(deps.workspaceId, ...(await scope(input.accountId)));
      if (!groups.ok) throw groups.error;
      return {
        groups: groups.value.map(({ level, count, samples }) => ({
          level,
          count,
          samples: samples.map(({ domain, newest }) => ({ domain, ...newest })),
        })),
      };
    },
    "services.list": async ({ accountId, level, offset }) => {
      const page = await list.execute(deps.workspaceId, ...(await scope(accountId)), {
        level,
        offset,
      });
      if (!page.ok) throw page.error;
      return {
        total: page.value.total,
        services: page.value.services.map((each) => ({
          domain: each.domain,
          ...each.newest,
          emails: each.emails,
          opened: each.opened,
          documents: each.documents,
          years: each.years,
          months: each.months,
          firstReceivedAt: each.firstReceivedAt,
          lastReceivedAt: each.lastReceivedAt,
          onceAYear: each.onceAYear,
          moved: each.moved,
          pinned: each.pinned,
        })),
      };
    },
    "services.choose": async ({ accountId, ...choice }) => {
      const [accountIds] = await scope(accountId);
      const saved = await choose.execute(deps.workspaceId, accountIds, choice);
      if (!saved.ok) throw saved.error;
      return {};
    },
  };
}
