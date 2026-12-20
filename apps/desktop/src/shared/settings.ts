import { AUTONOMY_LEVELS, type AutonomyLevel } from "@pochimail/actions/policies/autonomy";
import {
  type DocumentFolders,
  documentFoldersSchema,
  NO_DOCUMENT_FOLDERS,
} from "@pochimail/documents/model/folders";
import { type DocumentLayout, documentLayoutSchema } from "@pochimail/documents/model/layout";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import { USER_LOCALES, type UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { modelId } from "./models-status.ts";

export interface AppSettings {
  readonly autonomy: AutonomyLevel;
  readonly capabilities: Capabilities;
  readonly notifications: boolean;
  readonly theme: Theme;
  readonly motion: Motion;
  readonly scenes: boolean;
  readonly locale: UserLocale | null;
  readonly tidyCadence: TidyCadence;
  readonly summaryShown: boolean;
  readonly aiModel: string | null;
  readonly documentLayout: DocumentLayout | null;
  readonly documentFolders: DocumentFolders;
}

export const TIDY_CADENCES = ["as-it-arrives", "daily", "weekly", "on-request"] as const;
export type TidyCadence = (typeof TIDY_CADENCES)[number];
export const DEFAULT_TIDY_CADENCE: TidyCadence = "daily";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];
export const MOTIONS = ["system", "reduced"] as const;
export type Motion = (typeof MOTIONS)[number];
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
  autonomy: "suggest",
  capabilities: DEFAULT_CAPABILITIES,
  notifications: true,
  theme: "system",
  motion: "system",
  scenes: true,
  locale: null,
  tidyCadence: DEFAULT_TIDY_CADENCE,
  summaryShown: false,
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

export function normalizeSettings(raw: unknown): AppSettings {
  const row = isRecord(raw) ? raw : {};
  const autonomy = AUTONOMY_LEVELS.find((level) => level === row.autonomy);
  const theme = THEMES.find((value) => value === row.theme);
  const motion = MOTIONS.find((value) => value === row.motion);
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
    autonomy: autonomy ?? (row.autopilot === true ? "autopilot" : DEFAULT_APP_SETTINGS.autonomy),
    capabilities,
    notifications:
      typeof row.notifications === "boolean"
        ? row.notifications
        : DEFAULT_APP_SETTINGS.notifications,
    theme: theme ?? DEFAULT_APP_SETTINGS.theme,
    motion: motion ?? DEFAULT_APP_SETTINGS.motion,
    scenes: typeof row.scenes === "boolean" ? row.scenes : DEFAULT_APP_SETTINGS.scenes,
    locale,
    tidyCadence: tidyCadence ?? DEFAULT_TIDY_CADENCE,
    summaryShown: row.summaryShown === true,
    aiModel: modelId.safeParse(row.aiModel).data ?? null,
    documentLayout: documentLayoutSchema.safeParse(row.documentLayout).data ?? null,
    documentFolders:
      documentFoldersSchema.safeParse(row.documentFolders).data ?? NO_DOCUMENT_FOLDERS,
  };
}
