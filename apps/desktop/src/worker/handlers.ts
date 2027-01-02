import type { Account } from "@pochimail/accounts/model/account";
import type { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import type { CountTopics } from "@pochimail/classification/use-cases/count-topics";
import type { CountTypes } from "@pochimail/classification/use-cases/count-types";
import type { CountUnclassified } from "@pochimail/classification/use-cases/count-unclassified";
import type { GetDigestStatus } from "@pochimail/cleanup/use-cases/get-digest-status";
import type { GetLastCheck } from "@pochimail/cleanup/use-cases/get-last-check";
import type { GetOverview } from "@pochimail/cleanup/use-cases/get-overview";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { AccountId } from "@pochimail/kernel/ids";
import type { EventBus } from "@pochimail/pipeline/event-bus";
import type { DomainEvent } from "@pochimail/workflows/events";
import type { ScanRunner } from "@pochimail/workflows/use-cases/scan-runner";
import type { SyncResult, SyncRunner } from "@pochimail/workflows/use-cases/sync-runner";
import type { EventOf, OutputOf } from "#shared/ipc/contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import type { ManageSettings } from "./common/manage-settings.ts";
import { unwrapOrThrow } from "./common/unwrap-or-throw.ts";

interface HandlerDeps {
  readonly workspaceId: WorkspaceId;
  readonly listAccounts: ListAccounts;
  /** The registration that names an account. */
  readonly registrationIdOf: (account: Account) => string;
  /** What a registration calls its accounts, when it has a name for them. */
  readonly accountNameOf: (registrationId: string) => string | undefined;
  readonly lacksMailAccess: (account: Account) => boolean;
  readonly getOverview: GetOverview;
  readonly types: CountTypes;
  readonly unclassified: CountUnclassified;
  readonly topics: CountTopics;
  readonly digestStatus: GetDigestStatus;
  readonly lastCheck: GetLastCheck;
  readonly settings: ManageSettings;
  readonly scans: ScanRunner;
  readonly syncs: Pick<SyncRunner, "now" | "status" | "onChange" | "settled">;
  readonly events: Pick<EventBus<DomainEvent>, "subscribe">;
}

type FailureReason = Extract<EventOf<"app.events">, { type: "ActionFailed" }>["reason"];

type ScanFailureReason = Extract<EventOf<"app.events">, { type: "ScanFailed" }>["reason"];

const scanFailureReason = (code: string): ScanFailureReason => {
  if (code === "provider.offline") return "offline";
  if (code === "provider.rate_limited") return "rate-limited";
  if (code === "provider.auth_expired") return "auth-expired";
  if (code === "provider.failed") return "provider-failed";
  if (code === "ai.unavailable") return "model-unavailable";
  return "unknown";
};

type SyncResultView = OutputOf<"sync.now">["results"][number]["result"];

const syncView = (result: SyncResult): SyncResultView =>
  result.status === "rate-limited"
    ? { status: "rate-limited", resumeAt: Date.parse(result.resumeAt) }
    : result;

const failureReason = (code: string): FailureReason => {
  if (code === "storage.not_found") return "not-found";
  if (code === "provider.conflict") return "conflict";
  if (code === "operation.cancelled") return "cancelled";
  if (code.startsWith("provider.")) return "provider-error";
  return "unknown";
};

export interface WorkerHandlers extends Handlers {
  emitAppEvent(event: EventOf<"app.events">): void;
}

export function createHandlers(deps: HandlerDeps): WorkerHandlers {
  const { workspaceId } = deps;
  const nameOf = (account: Account) =>
    deps.accountNameOf(deps.registrationIdOf(account)) ?? account.address;
  const appEventEmitters = new Set<(event: EventOf<"app.events">) => void>();
  const needsReauth = new Map<string, string>();
  const reauthEntry = (account: Account, accountId: string, provider: string) => ({
    accountId,
    provider,
    reason: deps.lacksMailAccess(account) ? ("mail-access" as const) : ("auth-expired" as const),
  });
  const emitAppEvent = (event: EventOf<"app.events">) => {
    if (event.type === "NeedsReauth") needsReauth.set(event.accountId, event.provider);
    if (event.type === "Reconnected" || event.type === "AccountRemoved")
      needsReauth.delete(event.accountId);
    for (const emit of appEventEmitters) emit(event);
  };
  deps.events.subscribe("AccountStateChanged", async (event) => {
    if (event.payload.state !== "needs_reauth") return;
    const { accountId } = event.payload;
    const accounts = unwrapOrThrow(await deps.listAccounts.execute(workspaceId));
    const account = accounts.find((item) => item.id === accountId);
    if (account === undefined) return;
    emitAppEvent({ type: "NeedsReauth", ...reauthEntry(account, accountId, nameOf(account)) });
  });
  return {
    emitAppEvent,
    procedures: {
      "app.state": async () => {
        const accounts = unwrapOrThrow(await deps.listAccounts.execute(workspaceId));
        return {
          status: "ready",
          hasConnectedAccount: accounts.length > 0,
          needsReauth: accounts.flatMap((account) => {
            const lost = needsReauth.get(account.id);
            if (lost === undefined && !deps.lacksMailAccess(account)) return [];
            return [reauthEntry(account, account.id, lost ?? nameOf(account))];
          }),
        };
      },
      "accounts.list": async () =>
        unwrapOrThrow(await deps.listAccounts.execute(workspaceId)).map((account) => ({
          id: account.id,
          provider: deps.registrationIdOf(account),
          displayName: account.address,
        })),
      "overview.get": async (input) => {
        const overview = unwrapOrThrow(
          await deps.getOverview.execute(
            workspaceId,
            input.accountId === undefined ? undefined : unwrapOrThrow(AccountId(input.accountId)),
          ),
        );
        return overview;
      },
      "mailbox.types": async ({ accountIds }) => {
        return unwrapOrThrow(
          await deps.types.execute(
            workspaceId,
            accountIds.map((id) => unwrapOrThrow(AccountId(id))),
          ),
        );
      },
      "mailbox.unclassified": async ({ accountIds }) =>
        unwrapOrThrow(
          await deps.unclassified.execute(
            workspaceId,
            accountIds.map((id) => unwrapOrThrow(AccountId(id))),
          ),
        ),
      "mailbox.topics": async ({ accountIds }) =>
        unwrapOrThrow(
          await deps.topics.execute(
            workspaceId,
            accountIds.map((id) => unwrapOrThrow(AccountId(id))),
          ),
        ).map((topic) => ({ ...topic })),
      "scan.status": ({ accountIds }) =>
        deps.scans.live(accountIds.map((id) => unwrapOrThrow(AccountId(id)))),
      "digest.get": async ({ accountId }) => {
        const id = accountId === undefined ? undefined : unwrapOrThrow(AccountId(accountId));
        const ids =
          id === undefined
            ? unwrapOrThrow(await deps.listAccounts.execute(workspaceId)).map((a) => a.id)
            : [id];
        const checkedAt = unwrapOrThrow(await deps.lastCheck.execute(workspaceId, ids));
        return {
          ...deps.digestStatus.execute(id),
          ...(checkedAt === null ? {} : { generatedAt: checkedAt }),
        };
      },
      "settings.get": async () => unwrapOrThrow(await deps.settings.get(workspaceId)),
      "settings.update": async (patch) => {
        unwrapOrThrow(await deps.settings.update(workspaceId, patch));
      },
      "sync.status": ({ accountIds }) =>
        deps.syncs.status(accountIds.map((id) => unwrapOrThrow(AccountId(id)))).map((entry) => ({
          accountId: entry.accountId,
          running: entry.running,
          flagsUnread: entry.flagsUnread,
          last:
            entry.last === null
              ? null
              : { result: syncView(entry.last.result), at: Date.parse(entry.last.at) },
        })),
      "sync.now": async ({ accountId }) => {
        const results = await deps.syncs.now(
          accountId === undefined ? undefined : unwrapOrThrow(AccountId(accountId)),
        );
        return {
          results: results.map((entry) => ({
            accountId: entry.accountId,
            result: syncView(entry.result),
          })),
        };
      },
      "scan.start": async ({ accountId }) => {
        const id = unwrapOrThrow(AccountId(accountId));
        return unwrapOrThrow(await deps.scans.start(id, { after: deps.syncs.settled(id) }));
      },
      "scan.pause": ({ jobId }) => {
        unwrapOrThrow(deps.scans.pause(jobId));
      },
      "scan.resume": ({ jobId }) => {
        unwrapOrThrow(deps.scans.resume(jobId));
      },
    },
    subscriptions: {
      "scan.progress": ({ accountId }, emit) => {
        const stops = [
          deps.events.subscribe("ScanProgressed", (event) => {
            if (event.payload.accountId !== accountId) return;
            emit({
              accountId,
              phase: "classifying",
              processed: event.payload.processed,
              total: event.payload.total ?? null,
            });
          }),
          deps.events.subscribe("ScanCompleted", (event) => {
            if (event.payload.accountId !== accountId) return;
            const { processed, startedAt } = event.payload;
            emit({
              accountId,
              phase: "done",
              processed,
              total: processed,
              ...(startedAt === undefined ? {} : { startedAt: Date.parse(startedAt) }),
            });
          }),
        ];
        return () => {
          for (const stop of stops) stop();
        };
      },
      "app.events": (_input, emit) => {
        appEventEmitters.add(emit);
        const stops = [
          deps.syncs.onChange((change) =>
            emit({
              type: "SyncChanged",
              accountId: change.accountId,
              running: change.running,
              ...(change.result === undefined ? {} : { result: syncView(change.result) }),
            }),
          ),
          deps.events.subscribe("ActionApplied", (event) =>
            emit({ type: "ActionApplied", actionId: event.payload.actionId }),
          ),
          deps.events.subscribe("ActionUndone", (event) =>
            emit({ type: "ActionUndone", actionId: event.payload.actionId }),
          ),
          deps.events.subscribe("ActionFailed", (event) =>
            emit({
              type: "ActionFailed",
              actionId: event.payload.actionId,
              reason: failureReason(event.payload.errorCode),
            }),
          ),
          deps.events.subscribe("ScanCompleted", (event) =>
            emit({
              type: "ScanCompleted",
              accountId: event.payload.accountId,
              processed: event.payload.processed,
            }),
          ),
          deps.events.subscribe("ScanFailed", (event) =>
            emit({
              type: "ScanFailed",
              accountId: event.payload.accountId,
              reason: scanFailureReason(event.payload.errorCode),
              ...(event.payload.resumeAt === undefined
                ? {}
                : { resumeAt: Date.parse(event.payload.resumeAt) }),
            }),
          ),
          deps.events.subscribe("DigestReady", (event) =>
            emit({ type: "DigestReady", itemCount: event.payload.itemCount }),
          ),
        ];
        return () => {
          appEventEmitters.delete(emit);
          for (const stop of stops) stop();
        };
      },
    },
  };
}
