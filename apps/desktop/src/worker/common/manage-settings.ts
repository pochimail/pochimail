import type { AcceptedSender } from "@pochimail/actions/policies/accepted-senders";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { z } from "zod";
import {
  type AppSettings,
  DEFAULT_APP_SETTINGS,
  normalizeSettings,
  type SettingsStore,
  senderKey,
} from "#shared/settings.ts";

type Patch = { readonly [K in keyof AppSettings]?: AppSettings[K] | undefined };

const isUnreadableRow = (error: StorageError): boolean =>
  error.cause instanceof SyntaxError || error.cause instanceof z.ZodError;

export class ManageSettings {
  private readonly queues = new Map<WorkspaceId, Promise<unknown>>();

  private readonly reported = new Set<WorkspaceId>();

  constructor(private readonly deps: { readonly store: SettingsStore; readonly logger?: Logger }) {}

  async get(workspaceId: WorkspaceId): AsyncResult<AppSettings, StorageError> {
    const stored = await this.deps.store.get(workspaceId);
    if (stored.ok) return ok(normalizeSettings(stored.value));
    if (!isUnreadableRow(stored.error)) return stored;
    if (!this.reported.has(workspaceId)) {
      this.reported.add(workspaceId);
      this.deps.logger?.warn("settings row unreadable, using defaults", {
        code: stored.error.code,
      });
    }
    return ok(DEFAULT_APP_SETTINGS);
  }

  update(workspaceId: WorkspaceId, patch: Patch): AsyncResult<AppSettings, StorageError> {
    return this.queued(workspaceId, () => this.apply(workspaceId, patch));
  }

  acceptSender(
    workspaceId: WorkspaceId,
    sender: AcceptedSender,
  ): AsyncResult<AppSettings, StorageError> {
    return this.changeSenders(workspaceId, (senders) =>
      senders.some((each) => senderKey(each) === senderKey(sender))
        ? senders
        : [...senders, sender],
    );
  }

  stopSender(
    workspaceId: WorkspaceId,
    sender: Pick<AcceptedSender, "accountId" | "senderHash">,
  ): AsyncResult<AppSettings, StorageError> {
    return this.changeSenders(workspaceId, (senders) =>
      senders.filter((each) => senderKey(each) !== senderKey(sender)),
    );
  }

  forgetAccount(
    workspaceId: WorkspaceId,
    accountId: string,
  ): AsyncResult<AppSettings, StorageError> {
    return this.queued(workspaceId, async () => {
      const read = await this.get(workspaceId);
      if (!read.ok) return read;
      const { [accountId]: _, ...labelFolders } = read.value.labelFolders;
      const senders = read.value.senders.filter((each) => each.accountId !== accountId);
      const next = { ...read.value, senders, labelFolders };
      const saved = await this.deps.store.save(workspaceId, next);
      return saved.ok ? ok(next) : saved;
    });
  }

  private changeSenders(
    workspaceId: WorkspaceId,
    change: (senders: AppSettings["senders"]) => AppSettings["senders"],
  ): AsyncResult<AppSettings, StorageError> {
    return this.queued(workspaceId, async () => {
      const read = await this.get(workspaceId);
      if (!read.ok) return read;
      return this.apply(workspaceId, { senders: change(read.value.senders) });
    });
  }

  private queued<T>(workspaceId: WorkspaceId, work: () => Promise<T>): Promise<T> {
    const run = (this.queues.get(workspaceId) ?? Promise.resolve()).then(work);
    const tail = run.then(
      () => undefined,
      () => undefined,
    );
    this.queues.set(workspaceId, tail);
    void tail.then(() => {
      if (this.queues.get(workspaceId) === tail) this.queues.delete(workspaceId);
    });
    return run;
  }

  private async apply(
    workspaceId: WorkspaceId,
    patch: Patch,
  ): AsyncResult<AppSettings, StorageError> {
    const read = await this.get(workspaceId);
    if (!read.ok) return read;
    const current = read.value;
    const next: AppSettings = {
      senders: patch.senders ?? current.senders,
      notifications: patch.notifications ?? current.notifications,
      theme: patch.theme ?? current.theme,
      locale: patch.locale !== undefined ? patch.locale : current.locale,
      tidyCadence: patch.tidyCadence ?? current.tidyCadence,
      aiModel: patch.aiModel !== undefined ? patch.aiModel : current.aiModel,
      documentLayout:
        patch.documentLayout !== undefined ? patch.documentLayout : current.documentLayout,
      documentFolders: patch.documentFolders ?? current.documentFolders,
      // One account's answer leaves the others as they are.
      labelFolders: { ...current.labelFolders, ...patch.labelFolders },
    };
    const saved = await this.deps.store.save(workspaceId, next);
    return saved.ok ? ok(next) : saved;
  }
}
