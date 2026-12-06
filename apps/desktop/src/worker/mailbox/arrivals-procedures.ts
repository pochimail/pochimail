import type { ClassificationUnitOfWork } from "@pochimail/classification/ports/unit-of-work";
import { CountArrivals } from "@pochimail/classification/use-cases/count-arrivals";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Handlers } from "#shared/ipc/server.ts";

const unwrapOrThrow = <T>(result: { ok: true; value: T } | { ok: false; error: Error }): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

/** `mailbox.arrivals`: what each account received since its own instant, per type, for what is new since the last check. */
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
