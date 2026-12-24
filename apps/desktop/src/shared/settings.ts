import { CLEANABLE_LABELS } from "@pochimail/cleanup/policies/labels";
import {
  type DocumentFolders,
  documentFoldersSchema,
  NO_DOCUMENT_FOLDERS,
} from "@pochimail/documents/model/folders";
import { type DocumentLayout, documentLayoutSchema } from "@pochimail/documents/model/layout";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { timestampSchema } from "@pochimail/kernel/schemas";
import { USER_LOCALES, type UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { z } from "zod";
import { modelId } from "./models-status.ts";

export interface AppSettings {
  readonly rules: Rule[];
  readonly capabilities: Capabilities;
  readonly notifications: boolean;
  readonly theme: Theme;
  readonly locale: UserLocale | null;
  readonly tidyCadence: TidyCadence;
  readonly aiModel: string | null;
  readonly documentLayout: DocumentLayout | null;
  readonly documentFolders: DocumentFolders;
}

export const TIDY_CADENCES = ["as-it-arrives", "daily", "weekly", "on-request"] as const;
export type TidyCadence = (typeof TIDY_CADENCES)[number];
export const DEFAULT_TIDY_CADENCE: TidyCadence = "daily";

export const ruleSchema = z.object({ type: z.enum(CLEANABLE_LABELS), since: timestampSchema });
type Rule = z.infer<typeof ruleSchema>;

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const SETTINGS_LOCALES = USER_LOCALES;

export const CAPABILITIES = [
  "catch-what-matters",
  "declutter",
  "organize",
  "save-documents",
] as const;
export type Capability = (typeof CAPABILITIES)[number];
type Capabilities = { readonly [K in Capability]: boolean };

const DEFAULT_CAPABILITIES: Capabilities = {
  "catch-what-matters": true,
  declutter: true,
  organize: true,
  "save-documents": true,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  rules: [],
  capabilities: DEFAULT_CAPABILITIES,
  notifications: true,
  theme: "system",
  locale: null,
  tidyCadence: DEFAULT_TIDY_CADENCE,
  aiModel: null,
  documentLayout: null,
  documentFolders: NO_DOCUMENT_FOLDERS,
};

export interface SettingsStore {
  get(workspaceId: WorkspaceId): AsyncResult<AppSettings, StorageError>;
  save(workspaceId: WorkspaceId, settings: AppSettings): AsyncResult<void, StorageError>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function readRules(saved: unknown): AppSettings["rules"] {
  const byType = new Map<string, Rule>();
  for (const entry of Array.isArray(saved) ? saved : []) {
    const rule = ruleSchema.safeParse(entry).data;
    if (rule !== undefined) byType.set(rule.type, rule);
  }
  return [...byType.values()];
}

export function normalizeSettings(raw: unknown): AppSettings {
  const row = isRecord(raw) ? raw : {};
  const theme = THEMES.find((value) => value === row.theme);
  const locale = SETTINGS_LOCALES.find((value) => value === row.locale) ?? null;
  const tidyCadence = TIDY_CADENCES.find((value) => value === row.tidyCadence);
  const saved = isRecord(row.capabilities) ? row.capabilities : {};
  const capabilities = Object.fromEntries(
    CAPABILITIES.map((name) => {
      const value = saved[name];
      return [name, typeof value === "boolean" ? value : DEFAULT_CAPABILITIES[name]];
    }),
  ) as { -readonly [K in Capability]: boolean };
  return {
    rules: readRules(row.rules),
    capabilities,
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
  };
}
