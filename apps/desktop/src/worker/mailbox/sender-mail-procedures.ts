import type { Account } from "@pochimail/accounts/model/account";
import type { AccountsUnitOfWork } from "@pochimail/accounts/ports/unit-of-work";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { ListSenderMail } from "@pochimail/mailbox/use-cases/list-sender-mail";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { Handlers } from "#shared/ipc/server.ts";

export function createSenderMailProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: AccountsUnitOfWork;
  readonly providerFor: (account: Account) => MailProvider;
}): Handlers["procedures"] {
  return {
    "mail.fromSender": async ({ accountIds, domain, cursor }) => {
      const ids = accountIds.map((id) => unwrap(AccountId(id)));
      const accounts = new Map<AccountId, Account>();
      for (const id of ids)
        accounts.set(id, unwrap(await deps.uow.reads.accounts.get(deps.workspaceId, id)));
      const list = new ListSenderMail<MailProviderError>({
        readerOf: (id) => deps.providerFor(accounts.get(id) as Account),
      });
      const page = unwrap(
        await list.execute({ accountIds: ids, domain, cursor }, new AbortController().signal),
      );
      return { emails: [...page.emails], nextCursor: page.nextCursor };
    },
  };
}
