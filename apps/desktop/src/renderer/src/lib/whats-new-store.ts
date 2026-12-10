import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { callIsolated } from "@pochimail/kernel/common";
import { z } from "zod";

const KEY = "pochimail.whatsNew";
const checkSchema = z.object({
  since: z.number().int().nonnegative().nullable(),
  startedAt: z.number().int().nonnegative(),
  opened: z.array(emailTypeSchema).max(emailTypeSchema.options.length),
});
const checksSchema = z.record(z.string(), checkSchema);

type LastCheck = z.infer<typeof checkSchema>;
export type LastChecks = Readonly<Record<string, LastCheck>>;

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
  callIsolated(() => window.localStorage.setItem(KEY, JSON.stringify(value)));
};
