import { type AcceptedSender, SENDER_MODES } from "@pochimail/actions/policies/accepted-senders";
import {
  type DocumentFolders,
  documentFoldersSchema,
  NO_DOCUMENT_FOLDERS,
} from "@pochimail/documents/model/folders";
import { type DocumentLayout, documentLayoutSchema } from "@pochimail/documents/model/layout";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { accountIdSchema, timestampSchema } from "@pochimail/kernel/schemas";
import { USER_LOCALES, type UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { z } from "zod";
import { modelId } from "./models-status.ts";

export interface AppSettings {
  readonly senders: AcceptedSender[];
  readonly notifications: boolean;
  readonly theme: Theme;
  readonly locale: UserLocale | null;
  readonly tidyCadence: TidyCadence;
  readonly aiModel: string | null;
  readonly documentLayout: DocumentLayout | null;
  readonly documentFolders: DocumentFolders;
  /** Per account, the answer to "may labels be folders?"; absent until it was asked. */
  readonly labelFolders: Readonly<Record<string, boolean>>;
}

export const TIDY_CADENCES = ["as-it-arrives", "daily", "weekly", "on-request"] as const;
type TidyCadence = (typeof TIDY_CADENCES)[number];
const DEFAULT_TIDY_CADENCE: TidyCadence = "daily";

const senderSchema = z.object({
  accountId: accountIdSchema,
  senderHash: z.string().min(1).max(200),
  since: timestampSchema,
  mode: z.enum(SENDER_MODES),
});

export const labelFoldersSchema = z.record(z.string().min(1).max(200), z.boolean());

export const senderKey = (sender: Pick<AcceptedSender, "accountId" | "senderHash">): string =>
  `${sender.accountId} ${sender.senderHash}`;

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const SETTINGS_LOCALES = USER_LOCALES;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  senders: [],
  notifications: true,
  theme: "system",
  locale: null,
  tidyCadence: DEFAULT_TIDY_CADENCE,
  aiModel: null,
  documentLayout: null,
  documentFolders: NO_DOCUMENT_FOLDERS,
  labelFolders: {},
};

export interface SettingsStore {
  get(workspaceId: WorkspaceId): AsyncResult<AppSettings, StorageError>;
  save(workspaceId: WorkspaceId, settings: AppSettings): AsyncResult<void, StorageError>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function readSenders(saved: unknown): AppSettings["senders"] {
  const byKey = new Map<string, AcceptedSender>();
  for (const entry of Array.isArray(saved) ? saved : []) {
    const sender = senderSchema.safeParse(entry).data;
    if (sender !== undefined) byKey.set(senderKey(sender), sender);
  }
  return [...byKey.values()];
}

export function normalizeSettings(raw: unknown): AppSettings {
  const row = isRecord(raw) ? raw : {};
  const theme = THEMES.find((value) => value === row.theme);
  const locale = SETTINGS_LOCALES.find((value) => value === row.locale) ?? null;
  const tidyCadence = TIDY_CADENCES.find((value) => value === row.tidyCadence);
  return {
    senders: readSenders(row.senders),
    notifications:
      typeof row.notifications === "boolean"
        ? row.notifications
        : DEFAULT_APP_SETTINGS.notifications,
    theme: theme ?? DEFAULT_APP_SETTINGS.theme,
    locale,
    tidyCadence: tidyCadence ?? DEFAULT_TIDY_CADENCE,
    aiModel: modelId.safeParse(row.aiModel).data ?? null,
    documentLayout: documentLayoutSchema.safeParse(row.documentLayout).data ?? null,
    documentFolders:
      documentFoldersSchema.safeParse(row.documentFolders).data ?? NO_DOCUMENT_FOLDERS,
    labelFolders: labelFoldersSchema.safeParse(row.labelFolders).data ?? {},
  };
}
