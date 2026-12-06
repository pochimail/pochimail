import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { z } from "zod";

const KEY = "pochimail.whatsNew";
const checkSchema = z.object({
  /** When the previous check began (epoch ms): mail received from then on is new. `null` after a first scan. */
  since: z.number().int().nonnegative().nullable(),
  /** When the last finished check began: the next check counts from here. */
  startedAt: z.number().int().nonnegative(),
  /** The sections opened since the last check ended: their new mail is no longer pointed out. */
  opened: z.array(emailTypeSchema).max(emailTypeSchema.options.length),
});
const checksSchema = z.record(z.string(), checkSchema);

type LastCheck = z.infer<typeof checkSchema>;
/** Per account id. */
export type LastChecks = Readonly<Record<string, LastCheck>>;

/** Each account's last check, kept on this device so "+n" survives a restart; times and section names only (ADR 0014). */
export const readLastChecks = (): LastChecks => {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw === null ? undefined : checksSchema.safeParse(JSON.parse(raw));
    return parsed?.success ? parsed.data : {};
  } catch {
    return {};
  }
};

export const writeLastChecks = (value: LastChecks): void => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage can be blocked: what is new then lasts for this session only.
  }
};
