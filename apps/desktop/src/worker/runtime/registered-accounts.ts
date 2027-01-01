import type { Account } from "@pochimail/accounts/model/account";
import type { SqliteUnitOfWork } from "@pochimail/db/sqlite-unit-of-work";
import { StorageError } from "@pochimail/kernel/errors";
import { err } from "@pochimail/kernel/result";
import { isRegistered } from "@pochimail/providers/registry";

const unregistered = () => err(new StorageError("An account has a provider nobody registered"));
const known = (account: Account) => isRegistered(account.provider);

/** Refuses a stored account no registration serves, wherever accounts are loaded. */
export const onlyRegistered = (uow: SqliteUnitOfWork["uow"]): SqliteUnitOfWork["uow"] => ({
  ...uow,
  reads: {
    ...uow.reads,
    accounts: {
      ...uow.reads.accounts,
      get: async (workspaceId, id) => {
        const found = await uow.reads.accounts.get(workspaceId, id);
        return found.ok && !known(found.value) ? unregistered() : found;
      },
      list: async (workspaceId) => {
        const listed = await uow.reads.accounts.list(workspaceId);
        return listed.ok && !listed.value.every(known) ? unregistered() : listed;
      },
    },
  },
});
