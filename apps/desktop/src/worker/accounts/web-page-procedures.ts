import type { Account } from "@pochimail/accounts/model/account";
import type { AccountsUnitOfWork } from "@pochimail/accounts/ports/unit-of-work";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import { isOutlookPage } from "#shared/ipc/open-browser.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { MAIL_SERVICES } from "#shared/mail-services.ts";

export interface WebPageProcedureDeps {
  readonly openBrowser: (url: string) => Promise<void>;
  readonly outlookLink: (
    account: Account,
    messageId: string,
    signal: CancelSignal,
  ) => AsyncResult<string, MailProviderError>;
  readonly logger: Logger;
  readonly workspaceId: WorkspaceId;
  readonly uow: AccountsUnitOfWork;
}

/** The provider's own web pages, shown in the system browser. */
export const createWebPageProcedures = (
  deps: WebPageProcedureDeps,
): Pick<Handlers["procedures"], "accounts.openPasswordPage" | "accounts.openEmail"> => ({
  "accounts.openPasswordPage": async ({ provider }) => {
    const page = MAIL_SERVICES[provider].passwordPage;
    if (page !== undefined) await deps.openBrowser(page);
  },
  "accounts.openEmail": async ({ accountId, messageId }) => {
    const listed = await new ListAccounts({ uow: deps.uow }).execute(deps.workspaceId);
    if (!listed.ok) throw listed.error;
    const account = listed.value.find(({ id }) => id === accountId);
    if (account?.provider !== "graph") return { opened: false };
    const link = await deps.outlookLink(account, messageId, new AbortController().signal);
    if (!link.ok || !isOutlookPage(link.value)) {
      // The link names the message, so it is never logged.
      const cause = link.ok ? "unexpected host" : link.error.name;
      deps.logger.error(`email could not be opened (${cause})`);
      return { opened: false };
    }
    await deps.openBrowser(link.value);
    return { opened: true };
  },
});
