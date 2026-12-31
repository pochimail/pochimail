import type { Account } from "@pochimail/accounts/model/account";
import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import {
  accountSecretKey,
  type ConnectAccount,
} from "@pochimail/accounts/use-cases/connect-account";
import { presetFor, providerAt, resolvePreset } from "@pochimail/imap/presets";
import { createImapProvider, type ImapProvider } from "@pochimail/imap/provider";
import type { CancelSignal } from "@pochimail/kernel/common";
import { AuthExpired, ProviderFailed, StorageError } from "@pochimail/kernel/errors";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import { z } from "zod";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";
import { MAIL_SERVICES } from "#shared/mail-services.ts";
import type { ManageSettings } from "#worker/common/manage-settings.ts";

export const serviceOf = ({ provider, address }: Account): string | undefined => {
  if (provider !== "imap") return undefined;
  const preset = resolvePreset(address);
  return preset === null ? undefined : MAIL_SERVICES[preset.provider]?.name;
};

/** What the secret store holds for an IMAP account: nothing else remembers the server. */
const secretSchema = z.object({
  host: z.string().min(1),
  port: z.int().min(1).max(65535),
  password: z.string().min(1),
  /** The name the server took, when it refused the full address. */
  user: z.string().min(1).optional(),
});
type ImapSecret = z.infer<typeof secretSchema>;

const readSecret = (stored: string): ImapSecret | undefined => {
  try {
    return secretSchema.safeParse(JSON.parse(stored)).data;
  } catch {
    return undefined;
  }
};

/** The adapter asks a store for the password, so it is handed one that holds only that. */
const holding = (password: string): SecretStore => ({
  get: async () => ok(password),
  set: async () => ok(undefined),
  remove: async () => ok(undefined),
});

type ConnectOutcome = OutputOf<"accounts.connectImap">;
type ConnectFailure = Extract<ConnectOutcome, { status: "failed" }>["reason"];

const failed = (reason: ConnectFailure): ConnectOutcome => ({ status: "failed", reason });

const refusalOf = (error: Error): ConnectFailure =>
  error instanceof AuthExpired ? "wrong-password" : "unreachable";

interface ImapAccountsDeps {
  readonly workspaceId: WorkspaceId;
  readonly connectAccount: ConnectAccount;
  readonly secrets: SecretStore;
  readonly unsubscribe: OneClickSender;
  /** Read for whether the user let an account's labels be folders. */
  readonly settings: Pick<ManageSettings, "get">;
  readonly onSkipped: (count: number) => void;
  /** Trusts a test server's certificate; `net` accepts it for 127.0.0.1 only. */
  readonly ca: string | undefined;
}

interface ImapLogin extends ImapSecret {
  readonly address: string;
}

export function createImapAccounts(deps: ImapAccountsDeps) {
  const providers = new Map<string, ImapProvider>();
  const allowFolders = async (accountId: string) => {
    const read = await deps.settings.get(deps.workspaceId);
    return read.ok && read.value.labelFolders[accountId] === true;
  };
  const signIn = (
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
          ...(deps.ca !== undefined && host === "127.0.0.1" ? { ca: deps.ca } : {}),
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
    const built = await signIn(account, { ...secret.value, address: account.address }, signal);
    if (built.ok) providers.set(account.id, built.value);
    return built;
  };
  /** Signs in once, before anything is saved. */
  const check = (login: ImapLogin, signal: CancelSignal) =>
    signIn(
      // No account exists yet: the ids only satisfy the provider's shape.
      {
        workspaceId: deps.workspaceId,
        id: unwrap(AccountId(`acc_${crypto.randomUUID()}`)),
      },
      login,
      signal,
    );
  /** Apple documents both forms of an iCloud user name, and some clients only get in with the short one. */
  const signInNames = async (login: ImapLogin, signal: CancelSignal) => {
    const full = await check(login, signal);
    const refused = !full.ok && refusalOf(full.error) === "wrong-password";
    if (!refused || resolvePreset(login.address)?.provider !== "icloud")
      return { signedIn: full, user: undefined };
    const user = login.address.slice(0, login.address.lastIndexOf("@"));
    return { signedIn: await check({ ...login, user }, signal), user };
  };
  const connect = async (
    { address, password, provider, server }: InputOf<"accounts.connectImap">,
    signal: CancelSignal,
  ): Promise<ConnectOutcome> => {
    const endpoint = server ?? (provider === undefined ? null : presetFor(provider, address));
    if (endpoint === null) return failed("unreachable");
    const { host, port } = endpoint;
    const login = { address: address.trim().toLowerCase(), host, port, password };
    const { signedIn, user } = await signInNames(login, signal);
    if (signal.aborted) return { status: "cancelled" };
    if (!signedIn.ok) return failed(refusalOf(signedIn.error));
    const credentials = JSON.stringify({ host, port, password, user } satisfies ImapSecret);
    const connected = await deps.connectAccount.execute(
      { workspaceId: deps.workspaceId, provider: "imap", address: login.address, credentials },
      signal,
    );
    if (connected.ok)
      return { status: connected.value.status, accountId: connected.value.account.id };
    if (signal.aborted) return { status: "cancelled" };
    return failed(connected.error instanceof StorageError ? "storage-unavailable" : "unknown");
  };
  return {
    connect,
    preset: (address: string) => ({ provider: resolvePreset(address)?.provider ?? null }),
    server: async (account: Account): Promise<OutputOf<"accounts.imapServer">> => {
      const secret = await storedSecret(account);
      // Nothing to go by but the address.
      if (!secret.ok || secret.value === undefined)
        return { provider: resolvePreset(account.address)?.provider ?? null, server: null };
      const { host, port } = secret.value;
      const provider = providerAt(host);
      return { provider, server: provider === null ? { host, port } : null };
    },
    providerFor: (account: Account): ImapProvider => ({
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
