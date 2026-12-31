import { lookup } from "node:dns/promises";
import type { Account } from "@pochimail/accounts/model/account";
import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import { accountSecretKey, ConnectAccount } from "@pochimail/accounts/use-cases/connect-account";
import { RemoveAccount } from "@pochimail/accounts/use-cases/remove-account";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import { DamagedDatabase, openStorage } from "@pochimail/db/open-storage";
import { pruneStorage } from "@pochimail/db/prune";
import { createSqliteAttachmentCatalog } from "@pochimail/db/sqlite-attachment-catalog";
import { createSqliteDocumentStore } from "@pochimail/db/sqlite-document-store";
import { createSqliteJobQueue } from "@pochimail/db/sqlite-job-queue";
import { createSqliteLearnedRules } from "@pochimail/db/sqlite-learned-rules";
import { createSqliteUnitOfWork } from "@pochimail/db/sqlite-unit-of-work";
import { ResolveDestinations } from "@pochimail/documents/use-cases/resolve-destinations";
import { createGmailProvider } from "@pochimail/gmail/provider";
import { createGraphProvider } from "@pochimail/graph/provider";
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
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
import type { Handlers } from "#shared/ipc/server.ts";
import type { NotifyMessage } from "#shared/notifications.ts";
import type { OsScopeMessage } from "#shared/os-scope.ts";
import { createAccountProcedures } from "#worker/accounts/account-procedures.ts";
import { createImapAccounts } from "#worker/accounts/imap-account.ts";
import { createWorkerApp, type WorkerApp } from "#worker/app.ts";
import { ManageSettings } from "#worker/common/manage-settings.ts";
import { createNodeFolderWriter } from "#worker/documents/node-folder-writer.ts";
import type { ModelsControl } from "#worker/models/model-host-client.ts";
import { createSqliteSettingsStore } from "#worker/settings/sqlite-settings-store.ts";
import type { WorkerStart } from "#worker/start.ts";
import { createAccountAttachments } from "./account-attachments.ts";
import { fetchOutlookAddress } from "./outlook-address.ts";
import { publishOsScope, republishingOsScope } from "./publish-os-scope.ts";

const LOCAL_WORKSPACE = unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001"));
const QUEUE_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

const providerFetch =
  (network: NonNullable<AccountsRuntimeOptions["network"]>): Fetch =>
  (url, init) =>
    network.graph !== undefined && new URL(url).host === "graph.microsoft.com"
      ? network.graph.fetch(url, init)
      : network.gmailFetch(url, init);

export interface AccountsRuntimeOptions {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly timer: Timer;
  readonly logger: Logger;
  readonly classifier: Classifier;
  readonly power?: PowerMonitor;
  readonly sendNotification?: (message: NotifyMessage) => void;
  readonly postOsScope?: (message: OsScopeMessage) => void;
  readonly clearClassifierCache?: () => void;
  readonly onDamagedDatabase?: () => void;
  readonly clock?: Clock;
  readonly activity: WindowActivity;
  readonly models?: ModelsControl;
  readonly network?: {
    readonly oauthConfig: OAuthProviderConfig;
    readonly oauthFetch: FetchLike;
    readonly gmailFetch: Fetch;
    readonly graph?: { readonly oauthConfig: OAuthProviderConfig; readonly fetch: Fetch };
    readonly imapCa?: string;
  };
}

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
  if (!storage.ok) {
    if (storage.error instanceof DamagedDatabase) options.onDamagedDatabase?.();
    return undefined;
  }
  const clock = options.clock ?? { now: () => new Date() };
  void pruneStorage(storage.value, clock, QUEUE_RETENTION_MS)
    .then((pruned) => {
      if (!pruned.ok) throw pruned.error;
    })
    .catch(() => options.logger.error("old queue rows not pruned", { code: "storage.failed" }));
  const { uow, outboxStore } = createSqliteUnitOfWork(storage.value, clock);
  const oauthConfigs: Record<Exclude<Account["provider"], "imap">, OAuthProviderConfig> = {
    gmail: options.network?.oauthConfig ?? oauthProviderConfig("google"),
    graph: options.network?.graph?.oauthConfig ?? oauthProviderConfig("microsoft"),
  };
  const oauthFetch = options.network?.oauthFetch ?? platformFetch;

  const http = createRateLimitedClient({
    inner: createHttpClient({
      allowlist: egressPolicy.create(),
      ...(options.network === undefined ? {} : { fetch: providerFetch(options.network) }),
    }),
    clock,
    random: Math.random,
    sleep: systemSleep,
  });
  const tokenSources = new Map<string, OAuthTokenSource>();
  const tokensFor = (account: Account): OAuthTokenSource => {
    let source = tokenSources.get(account.id);
    if (source === undefined) {
      const config = oauthConfigs[account.provider === "graph" ? "graph" : "gmail"];
      const clientId = clientIdFrom(config, options.env);
      if (!clientId.ok) throw clientId.error;
      source = createAccessTokenSource({
        config,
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

  const oneClick = createOneClickUnsubscribe({
    resolve: async (host) => (await lookup(host, { all: true })).map((entry) => entry.address),
    logger: options.logger,
  });
  const onSkipped = (count: number) =>
    options.logger.warn("sync skipped unreadable messages", { count });
  const oauthAdapterDeps = (account: Account) => ({
    workspaceId: account.workspaceId,
    accountId: account.id,
    http,
    tokens: tokensFor(account),
    unsubscribe: oneClick,
    sync: { onSkipped },
  });
  const connectAccount = new ConnectAccount({
    uow,
    secrets: start.secrets,
    clock,
    ids: { next: (prefix) => `${prefix}_${crypto.randomUUID()}` },
  });
  const settingsStore = createSqliteSettingsStore(storage.value);
  const storedSettings = new ManageSettings({ store: settingsStore });
  const imap = createImapAccounts({
    settings: storedSettings,
    workspaceId: LOCAL_WORKSPACE,
    connectAccount,
    secrets: start.secrets,
    unsubscribe: oneClick,
    ca: options.network?.imapCa,
    onSkipped,
  });
  const gmailFor = (account: Account) => createGmailProvider(oauthAdapterDeps(account));
  const graphFor = (account: Account) => createGraphProvider(oauthAdapterDeps(account));
  const adapters = { gmail: gmailFor, graph: graphFor, imap: imap.providerFor };
  const providerFor = (account: Account) => adapters[account.provider](account);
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
    settings: settingsStore,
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
    providerFor,
    displayFor: providerFor,
    documents: {
      store: documentStore,
      catalog: attachmentCatalog,
      attachments: createAccountAttachments({ workspaceId: LOCAL_WORKSPACE, uow, providerFor }),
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
    configs: { google: oauthConfigs.gmail, microsoft: oauthConfigs.graph },
  });
  const accounts = createAccountProcedures({
    revoke: (provider, token, signal) => revoker.revoke(provider, token, signal),
    outlookAvailable: clientIdFrom(oauthConfigs.graph, options.env).ok,
    forgetTokens: (accountId) => {
      tokenSources.delete(accountId);
      imap.forget(accountId);
    },
    imap,
    openBrowser: start.openBrowser,
    outlookLink: (account, messageId, signal) => graphFor(account).fetchWebLink(messageId, signal),
    stopScans: app.stopScans,
    forgetAccount: app.forgetAccount,
    ...(options.clearClassifierCache === undefined
      ? {}
      : { clearClassifierCache: options.clearClassifierCache }),
    emit: app.emitAppEvent,
    logger: options.logger,
    workspaceId: LOCAL_WORKSPACE,
    uow,
    removeAccount: new RemoveAccount({ uow, secrets: start.secrets, revoker, clock }),
    connectAccount,
    signIn: async (provider, signal) => {
      const config = oauthConfigs[provider];
      const grant = await signIn.execute({ provider: config.id, tier: "modify", config }, signal);
      if (!grant.ok || provider === "gmail") return grant;
      const address = await fetchOutlookAddress(http, grant.value, signal);
      return address.ok ? ok({ ...grant.value, address: address.value }) : address;
    },
    startScan: async (accountId) => {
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
  const settings = storedSettings;
  const destinations = new ResolveDestinations({
    organization: {
      folders: async () => {
        const current = await settings.get(LOCAL_WORKSPACE);
        if (!current.ok) throw current.error;
        return current.value.documentFolders;
      },
    },
    store: documentStore,
  });
  const publish = () =>
    publishOsScope({
      accounts: () => uow.reads.accounts.list(LOCAL_WORKSPACE),
      destinations: () => destinations.execute(LOCAL_WORKSPACE),
      post: options.postOsScope ?? (() => undefined),
      logger: options.logger,
    });
  void publish();
  const handlers: Handlers = {
    procedures: republishingOsScope({ ...app.handlers.procedures, ...accounts }, publish),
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
