import { lookup } from "node:dns/promises";
import type { Account } from "@pochimail/accounts/model/account";
import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import { accountSecretKey, ConnectAccount } from "@pochimail/accounts/use-cases/connect-account";
import { RemoveAccount } from "@pochimail/accounts/use-cases/remove-account";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import { openStorage } from "@pochimail/db/open-storage";
import { createSqliteAttachmentCatalog } from "@pochimail/db/sqlite-attachment-catalog";
import { createSqliteDocumentStore } from "@pochimail/db/sqlite-document-store";
import { createSqliteJobQueue } from "@pochimail/db/sqlite-job-queue";
import { createSqliteLearnedRules } from "@pochimail/db/sqlite-learned-rules";
import { createSqliteUnitOfWork } from "@pochimail/db/sqlite-unit-of-work";
import { createGmailProvider } from "@pochimail/gmail/provider";
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { egressPolicy } from "@pochimail/net/egress/allowlist";
import { createHttpClient, type Fetch } from "@pochimail/net/egress/http-client";
import { createOneClickUnsubscribe } from "@pochimail/net/egress/one-click-unsubscribe";
import { createRateLimitedClient, systemSleep } from "@pochimail/net/egress/rate-limit";
import { type FetchLike, platformFetch } from "@pochimail/net/oauth/http";
import {
  clientIdFrom,
  type OAuthProviderConfig,
  oauthProviderConfig,
} from "@pochimail/net/oauth/providers";
import { createOAuthRevoker } from "@pochimail/net/oauth/revoke";
import { OAuthSignIn } from "@pochimail/net/oauth/sign-in";
import { createAccessTokenSource } from "@pochimail/net/oauth/tokens";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import type { WindowActivity } from "@pochimail/pipeline/window-activity";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { Handlers } from "#shared/ipc/server.ts";
import type { NotifyMessage } from "#shared/notifications.ts";
import type { DeviceName } from "#shared/platform-port.ts";
import { DEFAULT_APP_SETTINGS } from "#shared/settings.ts";
import { createAccountProcedures } from "#worker/accounts/account-procedures.ts";
import { createWorkerApp, type WorkerApp } from "#worker/app.ts";
import { createNodeFolderWriter } from "#worker/documents/node-folder-writer.ts";
import type { ModelsControl } from "#worker/models/model-host-client.ts";
import { createSqliteSettingsStore } from "#worker/settings/sqlite-settings-store.ts";
import type { WorkerStart } from "#worker/start.ts";
import { createAccountAttachments } from "./account-attachments.ts";
import { scopeTierFor } from "./scope-tier.ts";

/** The one local workspace of a device (Pochimail has no accounts of its own). */
const LOCAL_WORKSPACE = unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001"));

export interface AccountsRuntimeOptions {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly timer: Timer;
  readonly logger: Logger;
  readonly deviceName: () => DeviceName;
  readonly classifier: Classifier;
  /** Lets scans slow down or pause on battery and sleep. */
  readonly power?: PowerMonitor;
  /** Sends a notification to main, which shows it (ADR 0008). */
  readonly sendNotification?: (message: NotifyMessage) => void;
  /** Drops what the model host remembers of mail; called when an account is removed. */
  readonly clearClassifierCache?: () => void;
  /** Tests drive time and the machine's state; the app leaves these out. */
  readonly clock?: Clock;
  /** What the window is doing; main feeds it through the worker entry. */
  readonly activity: WindowActivity;
  /** The first-launch model download (a user install only). */
  readonly models?: ModelsControl;
  /** Tests point the providers at local fakes; the app leaves this out and uses the real hosts. */
  readonly network?: {
    readonly oauthConfig: OAuthProviderConfig;
    readonly oauthFetch: FetchLike;
    readonly gmailFetch: Fetch;
  };
}

/**
 * The real worker app: the encrypted database (key from main), the keychain-backed secret store, Google
 * sign-in and the Gmail provider over the egress policy, behind the same handlers the demo uses. Without
 * a key the database stays closed and the caller keeps its empty answers.
 */
export const createAccountsRuntime = (
  start: WorkerStart,
  options: AccountsRuntimeOptions,
):
  | (Pick<WorkerApp, "handlers" | "idle" | "stop" | "accountConnected"> & {
      readonly close: () => Promise<void>;
    })
  | undefined => {
  if (start.databaseKey === undefined) return undefined;
  const storage = openStorage(start.databasePath, start.databaseKey);
  start.databaseKey.fill(0);
  if (!storage.ok) return undefined;
  const clock = options.clock ?? { now: () => new Date() };
  const { uow, outboxStore } = createSqliteUnitOfWork(storage.value, clock);
  const oauthConfig = options.network?.oauthConfig ?? oauthProviderConfig("google");
  const oauthFetch = options.network?.oauthFetch ?? platformFetch;

  const http = createRateLimitedClient({
    inner: createHttpClient({
      allowlist: egressPolicy.create(),
      ...(options.network === undefined ? {} : { fetch: options.network.gmailFetch }),
    }),
    clock,
    random: Math.random,
    sleep: systemSleep,
  });
  // One token source per account keeps its access token cached between scans.
  const tokenSources = new Map<string, OAuthTokenSource>();
  const tokensFor = (account: Account): OAuthTokenSource => {
    let source = tokenSources.get(account.id);
    if (source === undefined) {
      const clientId = clientIdFrom(oauthConfig, options.env);
      if (!clientId.ok) throw clientId.error;
      source = createAccessTokenSource({
        config: oauthConfig,
        clientId: clientId.value,
        env: options.env,
        secretKey: accountSecretKey(account),
        secrets: start.secrets,
        fetch: oauthFetch,
        grantedScopes: account.grantedScopes,
      });
      tokenSources.set(account.id, source);
    }
    return source;
  };

  // The one dedicated path that may reach a host outside the allow-list (docs/security.md, ADR 0013).
  const oneClick = createOneClickUnsubscribe({
    resolve: async (host) => (await lookup(host, { all: true })).map((entry) => entry.address),
    logger: options.logger,
  });
  const gmailFor = (account: Account) =>
    createGmailProvider({
      workspaceId: account.workspaceId,
      accountId: account.id,
      http,
      tokens: tokensFor(account),
      unsubscribe: oneClick,
    });
  // The one place an account's kind picks its provider; nothing else branches on it. Outlook arrives in v1.1 (ADR 0011).
  const providerFactories: Record<Account["provider"], (account: Account) => MailProvider> = {
    gmail: gmailFor,
    graph: () => {
      throw new Error("Outlook is not supported yet");
    },
  };
  const documentStore = createSqliteDocumentStore(storage.value);
  const attachmentCatalog = createSqliteAttachmentCatalog(storage.value);

  const app = createWorkerApp({
    workspaceId: LOCAL_WORKSPACE,
    clock,
    random: Math.random,
    timer: options.timer,
    logger: options.logger,
    newJobId: () => crypto.randomUUID(),
    uow,
    outboxStore,
    queue: createSqliteJobQueue(storage.value, clock),
    settings: createSqliteSettingsStore(storage.value),
    learnedRules: createSqliteLearnedRules(storage.value),
    classifier: options.classifier,
    ...(options.models === undefined ? {} : { models: options.models }),
    ...(options.power === undefined ? {} : { power: options.power }),
    activity: options.activity,
    ...(options.sendNotification === undefined
      ? {}
      : { sendNotification: options.sendNotification }),
    ...(options.clearClassifierCache === undefined
      ? {}
      : { clearClassifierCache: options.clearClassifierCache }),
    providerFor: (account) => providerFactories[account.provider](account),
    displayFor: gmailFor,
    deviceName: options.deviceName,
    documents: {
      store: documentStore,
      catalog: attachmentCatalog,
      attachments: createAccountAttachments({
        workspaceId: LOCAL_WORKSPACE,
        uow,
        providerFor: gmailFor,
      }),
      writer: createNodeFolderWriter(),
      chooseFolder: start.chooseFolder,
    },
  });

  const signIn = new OAuthSignIn({
    env: options.env,
    openBrowser: start.openBrowser,
    fetch: oauthFetch,
  });
  const revoker = createOAuthRevoker({
    fetch: oauthFetch,
    configs: { google: oauthConfig },
  });
  const accounts = createAccountProcedures({
    revoke: (token, signal) => revoker.revoke("gmail", token, signal),
    forgetTokens: (accountId) => tokenSources.delete(accountId),
    stopScans: app.stopScans,
    forgetDigest: app.forgetDigest,
    ...(options.clearClassifierCache === undefined
      ? {}
      : { clearClassifierCache: options.clearClassifierCache }),
    emit: app.emitAppEvent,
    workspaceId: LOCAL_WORKSPACE,
    uow,
    removeAccount: new RemoveAccount({ uow, secrets: start.secrets, revoker, clock }),
    connectAccount: new ConnectAccount({
      uow,
      secrets: start.secrets,
      clock,
      ids: { next: (prefix) => `${prefix}_${crypto.randomUUID()}` },
    }),
    // The first consent follows the recommended autonomy; Setup's choice later re-prompts when it needs more (ADR 0007).
    signIn: (signal) =>
      signIn.execute(
        {
          provider: "google",
          tier: scopeTierFor(DEFAULT_APP_SETTINGS.autonomy),
          config: oauthConfig,
        },
        signal,
      ),
    // A scan of a new or reconnected account starts right after; a failure is the scan's own event, never the connect's.
    startScan: async (accountId) => {
      // Signing in again is how an expired sign-in is repaired; syncing is worth trying again.
      const parsed = AccountId(accountId);
      if (parsed.ok) app.accountConnected(parsed.value);
      try {
        const started = await app.handlers.procedures["scan.start"]?.({ accountId });
        if (started === undefined) throw new Error("scan.start is not served");
        return started;
      } catch {
        options.logger.error("scan could not start", {
          operation: "scan.start",
          code: "storage.failed",
        });
        throw new Error("scan could not start");
      }
    },
  });
  const handlers: Handlers = {
    procedures: { ...app.handlers.procedures, ...accounts },
    subscriptions: app.handlers.subscriptions,
  };
  return {
    handlers,
    idle: app.idle,
    stop: app.stop,
    accountConnected: app.accountConnected,
    close: async () => {
      await app.stop();
      storage.value.close();
    },
  };
};
