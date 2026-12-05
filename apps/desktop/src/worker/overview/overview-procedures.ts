import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import type { CleanupUnitOfWork } from "@pochimail/cleanup/ports/unit-of-work";
import { GetMailboxProfile } from "@pochimail/cleanup/use-cases/get-mailbox-profile";
import { GetWeek } from "@pochimail/cleanup/use-cases/get-week";
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Handlers } from "#shared/ipc/server.ts";

const unwrapOrThrow = <T>(result: { ok: true; value: T } | { ok: false; error: Error }): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

/** `overview.mailbox`: the Your mailbox ledger's counts, with every type listed (zeros when it holds no mail); `overview.week`: the quiet day's This week. */
export function createOverviewProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: CleanupUnitOfWork;
  readonly clock: Clock;
}): Handlers["procedures"] {
  const profile = new GetMailboxProfile({ uow: deps.uow, clock: deps.clock });
  const week = new GetWeek({ uow: deps.uow, clock: deps.clock });
  const accountOf = (accountId: string | undefined) =>
    accountId === undefined ? undefined : unwrapOrThrow(AccountId(accountId));
  return {
    "overview.week": async (input) =>
      unwrapOrThrow(await week.execute(deps.workspaceId, accountOf(input.accountId))),
    "overview.mailbox": async (input) => {
      const { months, categories, accounts } = unwrapOrThrow(
        await profile.execute(deps.workspaceId, accountOf(input.accountId)),
      );
      return {
        months: [...months],
        types: EMAIL_TYPES.map((type) => {
          const found = categories.find((row) => row.category === type);
          return {
            type,
            emails: found?.emails ?? 0,
            handled: found?.handled ?? 0,
            monthly: found === undefined ? months.map(() => 0) : [...found.monthly],
          };
        }),
        accounts: [...accounts],
      };
    },
  };
}
