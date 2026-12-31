import type { ClassificationUnitOfWork } from "@pochimail/classification/ports/unit-of-work";
import { CountArrivals } from "@pochimail/classification/use-cases/count-arrivals";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Handlers } from "#shared/ipc/server.ts";
import { unwrapOrThrow } from "#worker/common/unwrap-or-throw.ts";

export function createArrivalsProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: ClassificationUnitOfWork;
}): Handlers["procedures"] {
  const arrivals = new CountArrivals({ uow: deps.uow });
  return {
    "mailbox.arrivals": async ({ windows }) =>
      unwrapOrThrow(
        await arrivals.execute(
          deps.workspaceId,
          windows.map(({ accountId, since }) => ({
            accountId: unwrapOrThrow(AccountId(accountId)),
            since: new Date(since).toISOString(),
          })),
        ),
      ).map((found) => ({ ...found, types: { ...found.types } })),
  };
}
