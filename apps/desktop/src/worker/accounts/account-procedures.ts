import type { Account } from "@pochimail/accounts/model/account";
import type {
  MailSignIn,
  SignedIn,
  SignInRefusal,
  SignInRequest,
} from "@pochimail/accounts/ports/mail-sign-in";
import type { ConnectAccount } from "@pochimail/accounts/use-cases/connect-account";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { RemoveAccount } from "@pochimail/accounts/use-cases/remove-account";
import type { CancelSignal } from "@pochimail/kernel/common";
import {
  type Cancelled,
  type InvalidStateError,
  NotFound,
  type StorageError,
} from "@pochimail/kernel/errors";
import { AccountId } from "@pochimail/kernel/ids";
import {
  ANY_SERVER,
  declarationOf,
  isRegistered,
  serviceNamed,
} from "@pochimail/providers/registry";
import type { PasswordAccounts } from "#providers/adapters.ts";
import { causeName } from "#shared/cause-name.ts";
import type { EventOf, InputOf, OutputOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { createWebPageProcedures, type WebPageProcedureDeps } from "./web-page-procedures.ts";

interface AccountProcedureDeps extends WebPageProcedureDeps {
  readonly connectAccount: ConnectAccount;
  readonly removeAccount: RemoveAccount;
  readonly passwords: PasswordAccounts;
  readonly signInOf: (provider: string) => MailSignIn;
  /** What the Connect list offers in this build. */
  readonly available: string[];
  readonly startScan: (accountId: string) => Promise<{ readonly jobId: string }>;
  /** A new account waits for its owner to say how far back to read. */
  readonly awaitsChoice: (accountId: string) => Promise<boolean>;
  /** No scan starts for a waiting account, so its connection is announced here. */
  readonly deliverEvents: () => Promise<void>;
  readonly forgetTokens: (accountId: string) => void;
  readonly stopScans: (accountId: string) => Promise<void>;
  readonly forgetAccount: (accountId: string) => Promise<void>;
  readonly clearClassifierCache?: () => void;
  readonly emit: (event: EventOf<"app.events">) => void;
}

type ConnectInput = InputOf<"accounts.connect">;
/** A service is stored as the adapter it is reached through. */
const storedProviderOf = (id: string): string => (isRegistered(id) ? id : ANY_SERVER.id);

const requestOf = (input: ConnectInput): SignInRequest => {
  if (!("password" in input)) return { kind: "browser" };
  const { provider, address, password, server } = input;
  const service = serviceNamed(provider)?.id;
  return { kind: "password", address, password, service, server };
};

type ConnectOutcome = OutputOf<"accounts.connect">;
type SignInFailure = Exclude<ConnectOutcome, { status: "connected" | "already-connected" }>;
type ReconnectOutcome = OutputOf<"accounts.reconnect">;
type RemoveOutcome = OutputOf<"accounts.remove">;

const failureOf = ({ reason }: SignInRefusal): SignInFailure =>
  reason === "cancelled" ? { status: "cancelled" } : { status: "failed", reason };

const failureOfRemove = (error: StorageError | NotFound | Cancelled): RemoveOutcome => {
  if (error.code === "storage.not_found") return { status: "failed", reason: "not-found" };
  if (error.code === "storage.failed") return { status: "failed", reason: "storage-unavailable" };
  return { status: "failed", reason: "unknown" };
};

const failureOfConnect = (
  error: StorageError | InvalidStateError | Cancelled,
  aborted: boolean,
): SignInFailure => {
  if (aborted || error.code === "operation.cancelled") return { status: "cancelled" };
  if (error.code === "storage.failed") return { status: "failed", reason: "storage-unavailable" };
  return { status: "failed", reason: "unknown" };
};

type ReconnectFailure = Extract<ReconnectOutcome, { status: "failed" }>;
const reconnectFailure = (reason: ReconnectFailure["reason"]): ReconnectFailure => ({
  status: "failed",
  reason,
});

const refusal = (account: Account, { address }: SignedIn): ReconnectFailure | undefined =>
  address.trim().toLowerCase() === account.address ? undefined : reconnectFailure("wrong-account");

export const createAccountProcedures = (
  deps: AccountProcedureDeps,
): Pick<
  Handlers["procedures"],
  | "accounts.providers"
  | "accounts.connect"
  | "accounts.passwordPreset"
  | "accounts.passwordServer"
  | "accounts.openPasswordPage"
  | "accounts.openableEmail"
  | "accounts.openEmail"
  | "accounts.reconnect"
  | "accounts.remove"
  | "accounts.cancelConnect"
  | "scan.start"
> => {
  const signInFailed = (error: SignInRefusal): SignInFailure => {
    // The logger redacts long unbroken words, so the code is written as words.
    if (error.providerCode !== undefined)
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
  const discard = async <T>(
    provider: string,
    signedIn: SignedIn,
    except: string,
    answer: T,
  ): Promise<T> => {
    const address = signedIn.address.trim().toLowerCase();
    const heldElsewhere = (await accounts()).some(
      (account) =>
        account.id !== except && account.provider === provider && account.address === address,
    );
    if (!heldElsewhere)
      await deps.signInOf(provider).revoke(signedIn.credentials, new AbortController().signal);
    return answer;
  };
  const save = (provider: string, signedIn: SignedIn, signal: CancelSignal) =>
    deps.connectAccount.execute({ workspaceId: deps.workspaceId, provider, ...signedIn }, signal);
  const accountToReconnect = async (
    accountId: string,
  ): Promise<Account | ReconnectFailure | { status: "password-needed" }> => {
    const id = AccountId(accountId);
    if (!id.ok || removing.has(accountId)) return reconnectFailure("not-found");
    const found = await deps.uow.reads.accounts.get(deps.workspaceId, id.value);
    if (found.ok)
      return declarationOf(found.value.provider).oauth === undefined
        ? { status: "password-needed" }
        : found.value;
    return reconnectFailure(
      found.error.code === "storage.not_found" ? "not-found" : "storage-unavailable",
    );
  };
  const startScanWithoutFailingConnect = async (accountId: string) => {
    if (removing.has(accountId)) return;
    try {
      if (await deps.awaitsChoice(accountId)) await deps.deliverEvents();
      else await deps.startScan(accountId);
    } catch (cause) {
      deps.logger.error(`scan could not start (${causeName(cause)})`, { operation: "scan" });
    }
  };
  return {
    ...createWebPageProcedures(deps),
    "scan.start": async ({ accountId }) => {
      if (removing.has(accountId)) throw new NotFound("Account");
      return deps.startScan(accountId);
    },
    "accounts.cancelConnect": () => {
      waiting?.controller.abort();
    },
    "accounts.providers": () => ({ available: deps.available }),
    "accounts.connect": (input): Promise<ConnectOutcome> =>
      whileWaiting(undefined, async (signal) => {
        const provider = storedProviderOf(input.provider);
        const signedIn = await deps.signInOf(provider).signIn(requestOf(input), signal);
        if (!signedIn.ok) return signInFailed(signedIn.error);
        const connected = await save(provider, signedIn.value, signal);
        if (!connected.ok) return failureOfConnect(connected.error, signal.aborted);
        const { status } = connected.value;
        const accountId = connected.value.account.id;
        // Connecting again is how a new password is taken.
        if (status === "already-connected" && declarationOf(provider).oauth === undefined) {
          deps.forgetTokens(accountId);
          deps.emit({ type: "Reconnected", accountId });
        }
        await startScanWithoutFailingConnect(accountId);
        return { status, accountId };
      }),
    "accounts.passwordPreset": ({ address }) => deps.passwords.preset(address),
    "accounts.passwordServer": async ({ accountId }) => {
      const account = (await accounts()).find(({ id }) => id === accountId);
      if (account === undefined) throw new NotFound("Account");
      return deps.passwords.server(account);
    },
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
        const signedIn = await deps.signInOf(account.provider).signIn({ kind: "browser" }, signal);
        if (!signedIn.ok) return signInFailed(signedIn.error);
        const refused = refusal(account, signedIn.value);
        if (refused !== undefined)
          return discard(account.provider, signedIn.value, account.id, refused);
        if (removing.has(accountId)) return { status: "cancelled" };
        const stored = await save(
          account.provider,
          { ...signedIn.value, address: account.address },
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
