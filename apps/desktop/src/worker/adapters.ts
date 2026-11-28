import type { Account } from "@pochimail/accounts/model/account";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import type { AttachmentSource } from "@pochimail/documents/ports/attachment-source";
import type { DocumentIndex } from "@pochimail/documents/ports/document-index";
import type { FolderWriter } from "@pochimail/documents/ports/folder-writer";
import type { SavedDocumentStore } from "@pochimail/documents/ports/saved-document-store";
import type { Clock } from "@pochimail/kernel/clock";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { Logger } from "@pochimail/logger/logger";
import type { Timer } from "@pochimail/pipeline/event-batching";
import type { JobQueue } from "@pochimail/pipeline/job-queue";
import type { OutboxStore } from "@pochimail/pipeline/outbox";
import type { PowerMonitor } from "@pochimail/pipeline/power-monitor";
import type { WindowActivity } from "@pochimail/pipeline/window-activity";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import type { WorkflowUnitOfWork as UnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import type { NotifyMessage } from "../shared/notifications.ts";
import type { DeviceName } from "../shared/platform-port.ts";
import type { SettingsStore } from "../shared/settings.ts";
import type { DisplayReader } from "./review-procedures.ts";

/** What the Documents screen needs: where candidates and saves are recorded, the provider's attachments, the folder and its dialog. */
export interface DocumentAdapters {
  readonly index: DocumentIndex;
  readonly store: SavedDocumentStore;
  readonly attachments: AttachmentSource;
  readonly writer: FolderWriter;
  /** Main shows the folder dialog: the folder, or null when the person cancelled. */
  readonly chooseFolder: () => Promise<string | null>;
}

/**
 * Everything the worker needs from the outside, as ports. The fixture bundle (dev/E2E) and M2's SQLite and real
 * provider adapters are two implementations of this one shape; nothing in `createWorkerApp` or the handlers names either.
 */
export interface WorkerAdapters {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly random: () => number;
  readonly timer: Timer;
  readonly logger: Logger;
  /** A new, unique id for a scan job. */
  readonly newJobId: () => string;
  readonly uow: UnitOfWork;
  readonly outboxStore: OutboxStore;
  readonly queue: JobQueue;
  readonly settings: SettingsStore;
  readonly classifier: Classifier;
  /** Without it scans keep one classify batch at a time and never pause for power. */
  readonly power?: PowerMonitor;
  /** What the main window is doing, for the polling cadence (ADR 0004). */
  readonly activity: WindowActivity;
  /** One way to main, which shows Pochimail's own notifications; without it nothing is announced. */
  readonly sendNotification?: (message: NotifyMessage) => void;
  /** Drops what the model host remembers of mail; called when an account is removed. */
  readonly clearClassifierCache?: () => void;
  /** The mail provider of one connected account. */
  readonly providerFor: (account: Account) => MailProvider;
  /** Subjects and snippets of one account's emails, read live for the Review lists; without it they show counts only. */
  readonly displayFor?: (account: Account) => DisplayReader;
  readonly deviceName: () => DeviceName;
  /** Without it the Documents procedures are not served. */
  readonly documents?: DocumentAdapters;
}
