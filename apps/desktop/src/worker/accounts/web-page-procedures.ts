import type { Account } from "@pochimail/accounts/model/account";
import type { AccountsUnitOfWork } from "@pochimail/accounts/ports/unit-of-work";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { type MessageId, MessageId as messageIdOf, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { MessageLink } from "@pochimail/mailbox/ports/mail-reader";
import { serviceNamed } from "@pochimail/providers/registry";
import type { EmailApps } from "#shared/ipc/open-browser.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { unwrapOrThrow } from "#worker/common/unwrap-or-throw.ts";

export interface WebPageProcedureDeps {
  readonly openBrowser: (url: string) => Promise<void>;
  readonly emailApps: EmailApps;
  readonly messageLink: (
    account: Account,
    messageId: MessageId,
    signal: CancelSignal,
  ) => AsyncResult<MessageLink, MailProviderError>;
  readonly webmailOf: (account: Account) => { readonly home: string | undefined } | undefined;
  readonly logger: Logger;
  readonly workspaceId: WorkspaceId;
  readonly uow: AccountsUnitOfWork;
}

/** The provider's own pages and the user's emails, shown outside the app. */
export const createWebPageProcedures = (
  deps: WebPageProcedureDeps,
): Pick<
  Handlers["procedures"],
  "accounts.openPasswordPage" | "accounts.openableEmail" | "accounts.openEmail"
> => {
  const accounts = async () => {
    const listed = await new ListAccounts({ uow: deps.uow }).execute(deps.workspaceId);
    if (!listed.ok) throw listed.error;
    return listed.value;
  };
  return {
    "accounts.openPasswordPage": async ({ provider }) => {
      const page = serviceNamed(provider)?.passwordPage;
      if (page !== undefined) await deps.openBrowser(page);
    },
    "accounts.openableEmail": async () => {
      const inApp = await deps.emailApps.hasMailApp();
      return (await accounts())
        .filter((account) => {
          const webmail = deps.webmailOf(account);
          return webmail === undefined || webmail.home !== undefined || inApp;
        })
        .map(({ id }) => id);
    },
    "accounts.openEmail": async ({ accountId, messageId }) => {
      const account = (await accounts()).find(({ id }) => id === accountId);
      if (account === undefined) return { opened: false };
      const id = unwrapOrThrow(messageIdOf(messageId));
      const link = await deps.messageLink(account, id, new AbortController().signal);
      // The link and the id name the message, so neither is logged.
      if (!link.ok) {
        deps.logger.error(`email could not be opened (${link.error.name})`);
        return { opened: false };
      }
      const home = deps.webmailOf(account)?.home;
      const opened = await deps.emailApps.open(
        "webUrl" in link.value
          ? { web: link.value.webUrl }
          : {
              ...(link.value.messageId === null ? {} : { messageId: link.value.messageId }),
              ...(home === undefined ? {} : { web: home }),
            },
      );
      return { opened };
    },
  };
};
