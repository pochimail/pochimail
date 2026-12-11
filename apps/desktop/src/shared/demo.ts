export const DEMO_SEED = 20261117;
export type DemoScale = "small" | "full";

export const demoScale = (value: string | undefined): DemoScale | undefined =>
  value === "small" || value === "full" ? value : undefined;

export const demoFirstRun = (value: string | undefined): boolean => value === "1";

export const demoSignedOut = (value: string | undefined): boolean => value === "1";

export const demoScanPaceMs = (value: string | undefined): number | undefined => {
  const ms = Number(value);
  return Number.isInteger(ms) && ms > 0 ? ms : undefined;
};

export const demoDocuments = (value: string | undefined): number | undefined => {
  const count = Number(value);
  return value !== undefined &&
    value !== "" &&
    Number.isInteger(count) &&
    count >= 0 &&
    count <= 200_000
    ? count
    : undefined;
};

export const DEMO_PACED_PAGE_SIZE = 20;

export const demoSwitches = (
  demo: DemoScale | undefined,
  env: Readonly<Record<string, string | undefined>>,
): Record<string, string> => ({
  POCHIMAIL_DEMO: demo ?? "",
  ...(demo !== undefined && demoFirstRun(env.POCHIMAIL_DEMO_FIRST_RUN)
    ? { POCHIMAIL_DEMO_FIRST_RUN: "1" }
    : {}),
  ...(demo !== undefined && demoSignedOut(env.POCHIMAIL_DEMO_SIGNED_OUT)
    ? { POCHIMAIL_DEMO_SIGNED_OUT: "1" }
    : {}),
  ...(demo !== undefined && demoScanPaceMs(env.POCHIMAIL_DEMO_SCAN_PACE_MS) !== undefined
    ? { POCHIMAIL_DEMO_SCAN_PACE_MS: env.POCHIMAIL_DEMO_SCAN_PACE_MS ?? "" }
    : {}),
  ...(demo !== undefined && demoDocuments(env.POCHIMAIL_DEMO_DOCUMENTS) !== undefined
    ? { POCHIMAIL_DEMO_DOCUMENTS: env.POCHIMAIL_DEMO_DOCUMENTS ?? "" }
    : {}),
});
