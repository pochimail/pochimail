import { callIsolated } from "@pochimail/kernel/common";
import { z } from "zod";
import { logFailure } from "#renderer/lib/log-failure.ts";

const KEY = "pochimail.lastScan";
const lastScanSchema = z.object({
  at: z.number().int().nonnegative(),
  processed: z.number().int().nonnegative(),
});

export type LastScan = z.infer<typeof lastScanSchema>;

export const readLastScan = (): LastScan | null => {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw === null ? undefined : lastScanSchema.safeParse(JSON.parse(raw));
    return parsed?.success ? parsed.data : null;
  } catch (error) {
    logFailure("last-scan.read", error);
    return null;
  }
};

export const writeLastScan = (value: LastScan): void => {
  callIsolated(() => window.localStorage.setItem(KEY, JSON.stringify(value)));
};
