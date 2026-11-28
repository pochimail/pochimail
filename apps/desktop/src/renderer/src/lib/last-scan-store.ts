import { z } from "zod";

const KEY = "pochimail.lastScan";
const lastScanSchema = z.object({
  at: z.number().int().nonnegative(),
  processed: z.number().int().nonnegative(),
});

export type LastScan = z.infer<typeof lastScanSchema>;

/** When the last scan ended and how many emails it sorted, kept on this device so "Last scan 12 min ago" survives a restart. */
export const readLastScan = (): LastScan | null => {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw === null ? undefined : lastScanSchema.safeParse(JSON.parse(raw));
    return parsed?.success ? parsed.data : null;
  } catch {
    return null;
  }
};

export const writeLastScan = (value: LastScan): void => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage can be blocked: the caption then lasts for this session only.
  }
};
