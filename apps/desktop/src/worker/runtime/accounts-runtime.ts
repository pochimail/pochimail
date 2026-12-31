import { lookup } from "node:dns/promises";
import { ConnectAccount } from "@pochimail/accounts/use-cases/connect-account";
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
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { createOneClickUnsubscribe } from "@pochimail/net/egress/one-click-unsubscribe";
import { clientIdFrom } from "@pochimail/net/oauth/providers";
import { createOAuthRevoker } from "@pochimail/net/oauth/revoke";
import { OAuthSignIn } from "@pochimail/net/oauth/sign-in";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import type { WindowActivity } from "@pochimail/pipeline/window-activity";
import { createMailAdapters } from "#providers/adapters.ts";
import { graph } from "#providers/registry.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import type { NotifyMessage } from "#shared/notifications.ts";
import type { OsScopeMessage } from "#shared/os-scope.ts";
import { createAccountProcedures } from "#worker/accounts/account-procedures.ts";
import { createWorkerApp, type WorkerApp } from "#worker/app.ts";
import { ManageSettings } from "#worker/common/manage-settings.ts";
import { createNodeFolderWriter } from "#worker/documents/node-folder-writer.ts";
import type { ModelsControl } from "#worker/models/model-host-client.ts";
import { createSqliteSettingsStore } from "#worker/settings/sqlite-settings-store.ts";
import type { WorkerStart } from "#worker/start.ts";
import { createAccountAttachments } from "./account-attachments.ts";
import { createProviderNetwork, type ProviderNetworkOverrides } from "./provider-network.ts";
import { publishOsScope, republishingOsScope } from "./publish-os-scope.ts";
import { onlyRegistered } from "./registered-accounts.ts";

const LOCAL_WORKSPACE = unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001"));
const QUEUE_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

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
  readonly network?: ProviderNetworkOverrides & { readonly imapCa?: string };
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
  const { uow: stored, outboxStore } = createSqliteUnitOfWork(storage.value, clock);
  const uow = onlyRegistered(stored);
  const { oauthConfigs, oauthConfigOf, oauthFetch, httpOf } = createProviderNetwork(
    options.network,
    clock,
  );
  const oneClick = createOneClickUnsubscribe({
    resolve: async (host) => (await lookup(host, { all: true })).map((entry) => entry.address),
    logger: options.logger,
  });
  const connectAccount = new ConnectAccount({
    uow,
    secrets: start.secrets,
    clock,
    ids: { next: (prefix) => `${prefix}_${crypto.randomUUID()}` },
  });
  const settingsStore = createSqliteSettingsStore(storage.value);
  const storedSettings = new ManageSettings({ store: settingsStore });
  const adapters = createMailAdapters({
    env: options.env,
    secrets: start.secrets,
    fetch: oauthFetch,
    configOf: oauthConfigOf,
    httpOf,
    unsubscribe: oneClick,
    onSkipped: (count) => options.logger.warn("sync skipped unreadable messages", { count }),
    settings: storedSettings,
    workspaceId: LOCAL_WORKSPACE,
    connectAccount,
    imapCa: options.network?.imapCa,
  });
  const providerFor = adapters.of;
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
    configOf: (provider) => oauthConfigs[provider],
  });
  const accounts = createAccountProcedures({
    revoke: (provider, token, signal) => revoker.revoke(provider, token, signal),
    outlookAvailable: clientIdFrom(oauthConfigOf(graph.id), options.env).ok,
    forgetTokens: adapters.forget,
    imap: adapters.imap,
    openBrowser: start.openBrowser,
    outlookLink: adapters.webLink,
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
      const config = oauthConfigOf(provider);
      const grant = await signIn.execute({ tier: "modify", config }, signal);
      const addressOf = adapters.addressOf(provider);
      if (!grant.ok || addressOf === undefined) return grant;
      const address = await addressOf(grant.value, signal);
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
