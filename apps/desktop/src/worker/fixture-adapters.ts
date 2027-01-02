import type { Account } from "@pochimail/accounts/model/account";
import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { type ActionLog, actionLogSchema, inverseOf } from "@pochimail/actions/model/action";
import { automaticBatchId } from "@pochimail/actions/policies/accepted-senders";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import { createInMemoryLearnedRules } from "@pochimail/classification/testing/in-memory-learned-rules";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import type { Clock } from "@pochimail/kernel/clock";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { createInMemoryConnectionReads } from "@pochimail/mailbox/testing/in-memory-connections";
import type { Timer } from "@pochimail/pipeline/event-batching";
import {
  FIXTURE_NOW,
  type FixtureAccount,
  type GeneratedMailbox,
  generateMailbox,
} from "@pochimail/testing/fixture-mailbox/generator";
import {
  type FixtureMessage,
  readMailbox,
} from "@pochimail/testing/fixture-mailbox/mailbox-reader";
import { createInMemoryJobQueue } from "@pochimail/testing/in-memory-job-queue";
import { createInMemoryUnitOfWork } from "@pochimail/testing/in-memory-store";
import { scanCursorCodec } from "@pochimail/workflows/jobs/scan-pipeline";
import { DEMO_SEED, type DemoScale } from "#shared/demo.ts";
import { DEFAULT_APP_SETTINGS } from "#shared/settings.ts";
import type { WorkerAdapters } from "./app.ts";
import {
  demoConnectionMail,
  withDemoCompanyMail,
  withDemoConnections,
} from "./demo-connections.ts";
import {
  createDemoDocuments,
  DEMO_DOCUMENT_COUNT,
  DEMO_DOCUMENT_FOLDERS,
  demoDisplayFields,
  demoDocumentList,
} from "./demo-documents.ts";
import { createDemoMailboxes } from "./demo-mailboxes.ts";
import { ALWAYS_VISIBLE } from "./environment/static-environment.ts";
import { createInMemorySettingsStore } from "./settings/in-memory-settings-store.ts";

type Tx = Parameters<Parameters<ReturnType<typeof createInMemoryUnitOfWork>["uow"]["run"]>[0]>[0];

interface FixtureAdapterOptions {
  readonly scale: DemoScale;
  readonly timer: Timer;
  readonly logger: Logger;
  readonly classifier: Classifier;
  readonly newJobId: () => string;
  readonly pageSize?: number;
  readonly pageDelayMs?: number;
  readonly documents?: number;
  readonly writer?: FolderWriter;
  /** Nobody is connected yet: the fixture accounts wait for a sign-in. */
  readonly firstRun?: boolean;
}

/** The worker's adapters, and what the demo's sign-in needs besides. */
export type FixtureAdapters = WorkerAdapters & {
  readonly secrets: SecretStore;
  readonly seeded: readonly Account[];
};

export const DEMO_HISTORY_CAPS = { archived: 120, trashed: 40, unsubscribed: 30 } as const;

interface DemoPick {
  readonly kind: "archive" | "trash" | "unsubscribe";
  readonly message: FixtureMessage["message"];
}

function pickDemoHistory(mailbox: GeneratedMailbox, account: FixtureAccount): DemoPick[] {
  const labels = new Map(mailbox.labels.messages.map((l) => [l.messageId, l]));
  const picked: DemoPick[] = [];
  const counts = { archive: 0, trash: 0, unsubscribe: 0 };
  const read = readMailbox(account.mbox, {
    accountId: account.id,
    workspaceId: mailbox.workspaceId,
  });
  for (const { message } of read) {
    const label = labels.get(message.id);
    if (label?.signals.includes("has-document") && counts.trash < DEMO_HISTORY_CAPS.trashed) {
      counts.trash += 1;
      picked.push({ kind: "trash", message });
    } else if (
      label?.expectedSuggestion === "archive" &&
      counts.archive < DEMO_HISTORY_CAPS.archived
    ) {
      counts.archive += 1;
      picked.push({ kind: "archive", message });
    } else if (
      label?.expectedSuggestion === "unsubscribe" &&
      counts.unsubscribe < DEMO_HISTORY_CAPS.unsubscribed
    ) {
      counts.unsubscribe += 1;
      picked.push({ kind: "unsubscribe", message });
    }
  }
  return picked;
}

function demoHistoryEntries(workspaceId: string, picked: readonly DemoPick[]): ActionLog[] {
  const at = new Date(FIXTURE_NOW - 86_400_000).toISOString();
  const entries: ActionLog[] = [];
  for (const kind of ["trash", "archive"] as const) {
    const messageIds = picked.filter((p) => p.kind === kind).map((p) => p.message.id);
    if (messageIds.length === 0) continue;
    const command = { kind, messageIds };
    entries.push(
      actionLogSchema.parse({
        schemaVersion: 1,
        id: `log-demo-${kind}`,
        workspaceId,
        actionId: `act-demo-${kind}`,
        idempotencyKey: `demo-${kind}`,
        batchId: kind === "archive" ? automaticBatchId("demo") : `demo-${kind}`,
        outcome: "applied",
        command,
        inverse: inverseOf(command),
        irreversible: false,
        at,
      }),
    );
  }
  let n = 0;
  for (const p of picked) {
    if (p.kind !== "unsubscribe") continue;
    n += 1;
    entries.push(
      actionLogSchema.parse({
        schemaVersion: 1,
        id: `log-demo-unsubscribe-${n}`,
        workspaceId,
        actionId: `act-demo-unsubscribe-${n}`,
        idempotencyKey: `demo-unsubscribe-${n}`,
        batchId: "demo-unsubscribe",
        outcome: "applied",
        command: { kind: "unsubscribe", messageIds: [p.message.id] },
        inverse: null,
        irreversible: true,
        irreversibleReason: "An unsubscribe request cannot be recalled",
        at,
      }),
    );
  }
  return entries;
}

/** Connected before the demo opens, with all of their mail asked for. */
async function connectBeforehand(tx: Tx, accounts: readonly Account[]) {
  for (const account of accounts) {
    const saved = await tx.repositories.accounts.save(account);
    if (!saved.ok) return saved;
    const chosen = await tx.repositories.cursors.set(
      account.workspaceId,
      account.id,
      scanCursorCodec.encode({ scope: "demo-chosen", token: "" }),
    );
    if (!chosen.ok) return chosen;
  }
  return { ok: true as const, value: undefined };
}

export async function createFixtureAdapters(
  options: FixtureAdapterOptions,
): Promise<FixtureAdapters> {
  const mailbox = generateMailbox({ seed: DEMO_SEED, scale: options.scale });
  const startedAt = Date.now();
  const clock: Clock = { now: () => new Date(FIXTURE_NOW + (Date.now() - startedAt)) };
  const workspaceId = unwrap(WorkspaceId(mailbox.workspaceId));
  const store = createInMemoryUnitOfWork();
  const accounts: Account[] = mailbox.accounts.map((account) => ({
    schemaVersion: 1,
    id: unwrap(AccountId(account.id)),
    workspaceId,
    provider: account.provider,
    address: account.address,
    connectedAt: clock.now().toISOString(),
    grantedScopes: [],
  }));
  const demoDocuments = demoDocumentList(options.documents ?? DEMO_DOCUMENT_COUNT[options.scale]);
  const first = mailbox.accounts[0];
  const libraryAccount = accounts[0]?.id;
  const picked = first === undefined ? [] : pickDemoHistory(mailbox, first);
  const seeded = await store.uow.run(async (tx) => {
    const connected = await connectBeforehand(tx, options.firstRun === true ? [] : accounts);
    if (!connected.ok) return connected;
    const stored = await tx.repositories.messages.upsertMany(picked.map((p) => p.message));
    if (!stored.ok) return stored;
    for (const entry of demoHistoryEntries(mailbox.workspaceId, picked)) {
      const logged = await tx.repositories.actionLog.append(entry);
      if (!logged.ok) return logged;
    }
    return { ok: true as const, value: undefined };
  });
  if (!seeded.ok) throw seeded.error;

  const settings = createInMemorySettingsStore();
  await settings.save(workspaceId, {
    ...DEFAULT_APP_SETTINGS,
    documentFolders: DEMO_DOCUMENT_FOLDERS,
  });
  const demoDocs = demoDisplayFields(demoDocuments);
  const connectionMail = libraryAccount === undefined ? [] : demoConnectionMail(FIXTURE_NOW);
  const connectionReads = createInMemoryConnectionReads(() =>
    libraryAccount === undefined
      ? []
      : connectionMail.map(({ name: _, ...mail }) => ({
          ...mail,
          workspaceId,
          accountId: libraryAccount,
        })),
  );
  const mailboxOf = createDemoMailboxes({
    workspaceId: mailbox.workspaceId,
    fixtures: mailbox.accounts,
    extraFields: [
      ...demoDocs,
      ...connectionMail.map(({ messageId, name, domain }) => ({
        id: messageId,
        sender: name,
        domain,
        accountMail: false,
      })),
    ],
    timer: options.timer,
    pageSize: options.pageSize,
    pageDelayMs: options.pageDelayMs,
  });
  return {
    secrets: createInMemorySecretStore(),
    seeded: accounts,
    workspaceId,
    clock: clock,
    random: Math.random,
    timer: options.timer,
    logger: options.logger,
    newJobId: options.newJobId,
    uow: withDemoConnections(store.uow, connectionReads),
    outboxStore: store.outboxStore,
    queue: createInMemoryJobQueue(clock),
    settings,
    classifier: options.classifier,
    learnedRules: createInMemoryLearnedRules(),
    providerFor: (account) => {
      const { provider } = mailboxOf(account);
      if (account.id !== libraryAccount) return provider;
      return withDemoCompanyMail(provider, { workspaceId, accountId: account.id }, FIXTURE_NOW);
    },
    historyFor: (account) => mailboxOf(account).history,
    displayFor: (account) => mailboxOf(account).reader,
    activity: ALWAYS_VISIBLE,
    documents: await createDemoDocuments({
      workspaceId,
      accountId: libraryAccount,
      documents: demoDocuments,
      writer: options.writer,
    }),
  };
}
