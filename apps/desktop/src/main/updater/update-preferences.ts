import { readFileSync } from "node:fs";
import { z } from "zod";
import { writeFileAtomic } from "#main/atomic-write.ts";
import { versionSchema } from "#shared/update-calls.ts";

export const UPDATE_PREFERENCES_FILE = "update-preferences.json";

export type UpdatePrefs = {
  readonly autoCheck: boolean;
  readonly dismissedVersion: string | null;
};

export interface UpdatePreferences {
  load(): UpdatePrefs;
  save(prefs: UpdatePrefs): void;
}

const fileSchema = z.object({
  autoCheck: z.boolean().default(true),
  dismissedVersion: versionSchema.nullable().default(null),
});

const DEFAULTS: UpdatePrefs = { autoCheck: true, dismissedVersion: null };

export const createUpdatePreferences = (file: string): UpdatePreferences => ({
  load: () => {
    try {
      return fileSchema.parse(JSON.parse(readFileSync(file, "utf8")));
    } catch {
      return DEFAULTS;
    }
  },
  save: (prefs) => writeFileAtomic(file, JSON.stringify(prefs)),
});
