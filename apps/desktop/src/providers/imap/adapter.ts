import type { Account } from "@pochimail/accounts/model/account";
import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import { accountSecretKey } from "@pochimail/accounts/use-cases/connect-account";
import { readingFrom, sinceOf } from "@pochimail/imap/history";
import { providerAt, resolvePreset } from "@pochimail/imap/presets";
import { createImapProvider, type ImapProvider } from "@pochimail/imap/provider";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { AuthExpired, ProviderFailed, type StorageError } from "@pochimail/kernel/errors";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import { serviceNamed } from "@pochimail/providers/registry";
import { createPasswordSignIn, type ImapLogin, readSecret } from "#providers/imap/sign-in.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { AppSettings } from "#shared/settings.ts";

const webmailOf = ({ address }: Account) => serviceNamed(resolvePreset(address)?.provider)?.webmail;

/** The adapter asks a store for the password, so it is handed one that holds only that. */
const holding = (password: string): SecretStore => ({
  get: async () => ok(password),
  set: async () => ok(undefined),
  remove: async () => ok(undefined),
});

export interface ImapAccountsDeps {
  readonly workspaceId: WorkspaceId;
  readonly secrets: SecretStore;
  readonly unsubscribe: OneClickSender;
  /** Read for whether the user let an account's labels be folders. */
  readonly settings: {
    get(workspaceId: WorkspaceId): AsyncResult<Pick<AppSettings, "labelFolders">, StorageError>;
  };
  readonly onSkipped: (count: number) => void;
  /** Trusts a test server's certificate; `net` accepts it for 127.0.0.1 only. */
  readonly mailCa?: string | undefined;
}

export function createImapAccounts(deps: ImapAccountsDeps) {
  const providers = new Map<string, ImapProvider>();
  const allowFolders = async (accountId: string) => {
    const read = await deps.settings.get(deps.workspaceId);
    return read.ok && read.value.labelFolders[accountId] === true;
  };
  const providerOf = (
    owner: Pick<Account, "workspaceId" | "id">,
    { address, host, port, password, user = address }: ImapLogin,
    signal: CancelSignal,
  ) =>
    createImapProvider(
      {
        workspaceId: owner.workspaceId,
        accountId: owner.id,
        endpoint: {
          host,
          port,
          ...(deps.mailCa !== undefined && host === "127.0.0.1" ? { ca: deps.mailCa } : {}),
        },
        user,
        auth: { kind: "password", secrets: holding(password), key: "" },
        unsubscribe: deps.unsubscribe,
        allowFolders: () => allowFolders(owner.id),
        sync: { onSkipped: deps.onSkipped },
      },
      signal,
    );
  const storedSecret = async (account: Account) => {
    const stored = await deps.secrets.get(accountSecretKey(account));
    if (!stored.ok) return err(new ProviderFailed("The password could not be read"));
    return ok(stored.value === null ? undefined : readSecret(stored.value));
  };
  const open = async (account: Account, signal: CancelSignal) => {
    const known = providers.get(account.id);
    if (known !== undefined) return ok(known);
    const secret = await storedSecret(account);
    if (!secret.ok) return secret;
    if (secret.value === undefined) return err(new AuthExpired());
    const built = await providerOf(account, { ...secret.value, address: account.address }, signal);
    if (built.ok) providers.set(account.id, built.value);
    return built;
  };
  const check = (login: ImapLogin, signal: CancelSignal) =>
    providerOf(
      // No account exists yet: the ids only satisfy the provider's shape.
      {
        workspaceId: deps.workspaceId,
        id: unwrap(AccountId(`acc_${crypto.randomUUID()}`)),
      },
      login,
      signal,
    );
  return {
    signIn: createPasswordSignIn(check),
    webmail: (account: Account) => ({ home: webmailOf(account) }),
    preset: (address: string) => ({ provider: resolvePreset(address)?.provider ?? null }),
    server: async (account: Account): Promise<OutputOf<"accounts.passwordServer">> => {
      const secret = await storedSecret(account);
      // Nothing to go by but the address.
      if (!secret.ok || secret.value === undefined)
        return { provider: resolvePreset(account.address)?.provider ?? null, server: null };
      const { host, port } = secret.value;
      const provider = providerAt(host);
      return { provider, server: provider === null ? { host, port } : null };
    },
    of: (account: Account): ImapProvider => ({
      sinceOf,
      readingFrom,
      countSince: async (since, page, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.countSince(since, page, signal) : opened;
      },
      sync: async (cursor, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.sync(cursor, signal) : opened;
      },
      searchSubjects: async (terms, page, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.searchSubjects(terms, page, signal) : opened;
      },
      flaggedIds: async (page, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.flaggedIds(page, signal) : opened;
      },
      searchSender: async (domain, page, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.searchSender(domain, page, signal) : opened;
      },
      fetchMessages: async (ids, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.fetchMessages(ids, signal) : opened;
      },
      messageLink: async (id, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.messageLink(id, signal) : opened;
      },
      needsLabelFolders: async (signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.needsLabelFolders(signal) : opened;
      },
      mailboxState: async (page, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.mailboxState(page, signal) : opened;
      },
      missingIds: async (ids, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.missingIds(ids, signal) : opened;
      },
      fetchDisplayFields: async (ids, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.fetchDisplayFields(ids, signal) : opened;
      },
      applyCommands: async (commands, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.applyCommands(commands, signal) : opened;
      },
      listAttachments: async (messageIds, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.listAttachments(messageIds, signal) : opened;
      },
      downloadAttachment: async (messageId, partId, signal) => {
        const opened = await open(account, signal);
        return opened.ok ? opened.value.downloadAttachment(messageId, partId, signal) : opened;
      },
    }),
    forget: (accountId: string): void => {
      providers.delete(accountId);
    },
  };
}
