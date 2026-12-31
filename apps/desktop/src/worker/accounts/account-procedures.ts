import type { Account } from "@pochimail/accounts/model/account";
import type { AccountsUnitOfWork } from "@pochimail/accounts/ports/unit-of-work";
import type { ConnectAccount } from "@pochimail/accounts/use-cases/connect-account";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { RemoveAccount } from "@pochimail/accounts/use-cases/remove-account";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import {
  Cancelled,
  type InvalidStateError,
  NotFound,
  ProviderFailed,
  StorageError,
} from "@pochimail/kernel/errors";
import { AccountId, type WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import { InvalidCallback, MissingClientConfig, SignInCancelled } from "@pochimail/net/oauth/errors";
import type { SignInError, SignInGrant } from "@pochimail/net/oauth/sign-in";
import { causeName } from "#shared/cause-name.ts";
import type { EventOf, InputOf, OutputOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { MAIL_SERVICES } from "#shared/mail-services.ts";
import type { createImapAccounts } from "./imap-account.ts";

type OAuthAccount = Exclude<Account["provider"], "imap">;

interface AccountProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly uow: AccountsUnitOfWork;
  readonly connectAccount: ConnectAccount;
  readonly removeAccount: RemoveAccount;
  readonly imap: Pick<ReturnType<typeof createImapAccounts>, "preset" | "server" | "connect">;
  readonly signIn: (
    provider: OAuthAccount,
    signal: CancelSignal,
  ) => AsyncResult<SignInGrant, SignInError>;
  readonly outlookAvailable: boolean;
  readonly openBrowser: (url: string) => Promise<void>;
  readonly startScan: (accountId: string) => Promise<{ readonly jobId: string }>;
  readonly revoke: (
    provider: Account["provider"],
    refreshToken: string,
    signal: CancelSignal,
  ) => Promise<unknown>;
  readonly forgetTokens: (accountId: string) => void;
  readonly stopScans: (accountId: string) => Promise<void>;
  readonly forgetAccount: (accountId: string) => Promise<void>;
  readonly clearClassifierCache?: () => void;
  readonly logger: Logger;
  readonly emit: (event: EventOf<"app.events">) => void;
}

type ConnectInput = InputOf<"accounts.connect">;
const PROVIDER_KINDS: Record<ConnectInput["provider"], OAuthAccount> = {
  google: "gmail",
  microsoft: "graph",
};

type ConnectOutcome = OutputOf<"accounts.connect">;
type SignInFailure = Exclude<ConnectOutcome, { status: "connected" | "already-connected" }>;
type ReconnectOutcome = OutputOf<"accounts.reconnect">;
type RemoveOutcome = OutputOf<"accounts.remove">;
type ImapOutcome = OutputOf<"accounts.connectImap">;

const failureOf = (error: SignInError): SignInFailure => {
  if (error instanceof SignInCancelled) return { status: "cancelled" };
  if (error instanceof MissingClientConfig) return { status: "failed", reason: "not-configured" };
  if (error instanceof InvalidCallback && error.reason === "admin-approval")
    return { status: "failed", reason: "admin-approval" };
  if (error instanceof ProviderFailed || error instanceof InvalidCallback)
    return { status: "failed", reason: "provider-failed" };
  return { status: "failed", reason: "unknown" };
};

const failureOfRemove = (error: StorageError | NotFound | Cancelled): RemoveOutcome => {
  if (error instanceof NotFound) return { status: "failed", reason: "not-found" };
  if (error instanceof StorageError) return { status: "failed", reason: "storage-unavailable" };
  return { status: "failed", reason: "unknown" };
};

const failureOfConnect = (
  error: StorageError | InvalidStateError | Cancelled,
  aborted: boolean,
): SignInFailure => {
  if (aborted || error instanceof Cancelled) return { status: "cancelled" };
  if (error instanceof StorageError) return { status: "failed", reason: "storage-unavailable" };
  return { status: "failed", reason: "unknown" };
};

type ReconnectFailure = Extract<ReconnectOutcome, { status: "failed" }>;
const reconnectFailure = (reason: ReconnectFailure["reason"]): ReconnectFailure => ({
  status: "failed",
  reason,
});

const refusal = (account: Account, grant: SignInGrant): ReconnectFailure | undefined => {
  if (grant.address === undefined) return reconnectFailure("no-address");
  const sameMailbox =
    grant.accountProvider === account.provider &&
    grant.address.trim().toLowerCase() === account.address;
  return sameMailbox ? undefined : reconnectFailure("wrong-account");
};

export const createAccountProcedures = (
  deps: AccountProcedureDeps,
): Pick<
  Handlers["procedures"],
  | "accounts.providers"
  | "accounts.connect"
  | "accounts.imapPreset"
  | "accounts.imapServer"
  | "accounts.openPasswordPage"
  | "accounts.connectImap"
  | "accounts.reconnect"
  | "accounts.remove"
  | "accounts.cancelConnect"
  | "scan.start"
> => {
  const signInFailed = (error: SignInError): SignInFailure => {
    // The logger redacts long unbroken words, so the code is written as words.
    if (error instanceof InvalidCallback && error.providerCode !== undefined)
      deps.logger.error(`sign-in refused by provider (${error.providerCode.replaceAll("_", " ")})`);
    return failureOf(error);
  };
  const list = new ListAccounts({ uow: deps.uow });
  const accounts = async () => {
    const listed = await list.execute(deps.workspaceId);
    if (!listed.ok) throw listed.error;
    return listed.value;
  };
  const removing = new Set<string>();
  let waiting:
    | { controller: AbortController; accountId?: string; ended: Promise<unknown> }
    | undefined;
  const whileWaiting = async <T>(
    accountId: string | undefined,
    run: (signal: CancelSignal) => Promise<T>,
  ): Promise<T> => {
    waiting?.controller.abort();
    const controller = new AbortController();
    const running = run(controller.signal);
    const current = {
      controller,
      ended: Promise.allSettled([running]),
      ...(accountId === undefined ? {} : { accountId }),
    };
    waiting = current;
    try {
      return await running;
    } finally {
      if (waiting === current) waiting = undefined;
    }
  };
  const revokeGrant = (grant: SignInGrant) =>
    deps.revoke(grant.accountProvider, grant.refreshToken, new AbortController().signal);
  const discard = async <T>(grant: SignInGrant, except: string, answer: T): Promise<T> => {
    const address = grant.address?.trim().toLowerCase();
    const heldElsewhere = (await accounts()).some(
      (account) =>
        account.id !== except &&
        account.provider === grant.accountProvider &&
        account.address === address,
    );
    if (!heldElsewhere) await revokeGrant(grant);
    return answer;
  };
  const accountToReconnect = async (
    accountId: string,
  ): Promise<
    (Account & { provider: OAuthAccount }) | ReconnectFailure | { status: "password-needed" }
  > => {
    const id = AccountId(accountId);
    if (!id.ok || removing.has(accountId)) return reconnectFailure("not-found");
    const found = await deps.uow.reads.accounts.get(deps.workspaceId, id.value);
    if (found.ok) {
      const { provider } = found.value;
      if (provider === "imap") return { status: "password-needed" };
      return { ...found.value, provider };
    }
    return reconnectFailure(found.error instanceof NotFound ? "not-found" : "storage-unavailable");
  };
  const startScanWithoutFailingConnect = async (accountId: string) => {
    if (removing.has(accountId)) return;
    try {
      await deps.startScan(accountId);
    } catch (cause) {
      deps.logger.error(`scan could not start (${causeName(cause)})`, { operation: "scan" });
    }
  };
  return {
    "scan.start": async ({ accountId }) => {
      if (removing.has(accountId)) throw new NotFound("Account");
      return deps.startScan(accountId);
    },
    "accounts.cancelConnect": () => {
      waiting?.controller.abort();
    },
    "accounts.providers": () => ({ outlook: deps.outlookAvailable }),
    "accounts.connect": ({ provider }): Promise<ConnectOutcome> =>
      whileWaiting(undefined, async (signal) => {
        const grant = await deps.signIn(PROVIDER_KINDS[provider], signal);
        if (!grant.ok) return signInFailed(grant.error);
        if (grant.value.address === undefined) {
          await revokeGrant(grant.value);
          return { status: "failed", reason: "no-address" };
        }
        const connected = await deps.connectAccount.execute(
          {
            workspaceId: deps.workspaceId,
            provider: grant.value.accountProvider,
            address: grant.value.address,
            credentials: grant.value.refreshToken,
            grantedScopes: grant.value.scopes,
          },
          signal,
        );
        if (!connected.ok) return failureOfConnect(connected.error, signal.aborted);
        const accountId = connected.value.account.id;
        await startScanWithoutFailingConnect(accountId);
        return { status: connected.value.status, accountId };
      }),
    "accounts.imapPreset": ({ address }) => deps.imap.preset(address),
    "accounts.imapServer": async ({ accountId }) => {
      const account = (await accounts()).find(({ id }) => id === accountId);
      if (account === undefined) throw new NotFound("Account");
      return deps.imap.server(account);
    },
    "accounts.openPasswordPage": async ({ provider }) => {
      const page = MAIL_SERVICES[provider].passwordPage;
      if (page !== undefined) await deps.openBrowser(page);
    },
    "accounts.connectImap": (input): Promise<ImapOutcome> =>
      whileWaiting(undefined, async (signal) => {
        const outcome = await deps.imap.connect(input, signal);
        if (outcome.status !== "connected" && outcome.status !== "already-connected")
          return outcome;
        // Connecting again is how a new app password is taken.
        if (outcome.status === "already-connected") {
          deps.forgetTokens(outcome.accountId);
          deps.emit({ type: "Reconnected", accountId: outcome.accountId });
        }
        await startScanWithoutFailingConnect(outcome.accountId);
        return outcome;
      }),
    "accounts.remove": async ({ accountId }): Promise<RemoveOutcome> => {
      const id = AccountId(accountId);
      if (!id.ok) return { status: "failed", reason: "not-found" };
      removing.add(accountId);
      try {
        if (waiting?.accountId === accountId) {
          waiting.controller.abort();
          await waiting.ended;
        }
        await deps.stopScans(accountId);
        deps.forgetTokens(accountId);
        const removed = await deps.removeAccount.execute(
          { workspaceId: deps.workspaceId, accountId: id.value },
          new AbortController().signal,
        );
        if (!removed.ok) return failureOfRemove(removed.error);
        await deps.forgetAccount(accountId);
        deps.clearClassifierCache?.();
        deps.emit({ type: "AccountRemoved", accountId });
        return { status: "removed", remoteRevoked: removed.value.remoteRevoked };
      } finally {
        removing.delete(accountId);
      }
    },
    "accounts.reconnect": ({ accountId }): Promise<ReconnectOutcome> =>
      whileWaiting<ReconnectOutcome>(accountId, async (signal) => {
        const account = await accountToReconnect(accountId);
        if ("status" in account) return account;
        const grant = await deps.signIn(account.provider, signal);
        if (!grant.ok) return signInFailed(grant.error);
        const { refreshToken, scopes, accountProvider } = grant.value;
        const refused = refusal(account, grant.value);
        if (refused !== undefined) return discard(grant.value, account.id, refused);
        if (removing.has(accountId)) return { status: "cancelled" };
        const stored = await deps.connectAccount.execute(
          {
            workspaceId: deps.workspaceId,
            provider: accountProvider,
            address: account.address,
            credentials: refreshToken,
            grantedScopes: scopes,
          },
          signal,
        );
        if (!stored.ok) return failureOfConnect(stored.error, signal.aborted);
        deps.forgetTokens(account.id);
        deps.emit({ type: "Reconnected", accountId: account.id });
        await startScanWithoutFailingConnect(account.id);
        return { status: "reconnected" };
      }),
  };
};
