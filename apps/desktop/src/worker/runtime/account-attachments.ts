import type { Account } from "@pochimail/accounts/model/account";
import type { AccountsUnitOfWork } from "@pochimail/accounts/ports/unit-of-work";
import type { AttachmentSource } from "@pochimail/documents/ports/attachment-source";
import type { GmailProvider } from "@pochimail/gmail/provider";
import { ProviderFailed } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err } from "@pochimail/kernel/result";

/** Reads attachments through the provider of the account they belong to; an account that is gone has none to read. */
export const createAccountAttachments = (deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: AccountsUnitOfWork;
  readonly providerFor: (
    account: Account,
  ) => Pick<GmailProvider, "listAttachments" | "downloadAttachment">;
}): AttachmentSource => {
  const providerOf = async (accountId: AccountId) => {
    const account = await deps.uow.reads.accounts.get(deps.workspaceId, accountId);
    return account.ok ? deps.providerFor(account.value) : undefined;
  };
  const gone = () => err(new ProviderFailed("Account no longer exists"));
  return {
    async list(accountId, messageIds, signal) {
      const provider = await providerOf(accountId);
      return provider === undefined ? gone() : provider.listAttachments(messageIds, signal);
    },
    async download(accountId, messageId, partId, signal) {
      const provider = await providerOf(accountId);
      return provider === undefined
        ? gone()
        : provider.downloadAttachment(messageId, partId, signal);
    },
  };
};
