import { z } from "zod";

/**
 * Build-time switch for the real-mode E2E seam (#255). The main and worker bundles read it as the `__POCHIMAIL_E2E_SEAM__`
 * global, which Vite replaces with a literal: in a build without `POCHIMAIL_E2E=1` the seam code and the name of its
 * environment variable are gone (`packaging/e2e-seam-check.ts` proves it on the packaged app).
 */
declare const __POCHIMAIL_E2E_SEAM__: boolean | undefined;

const seamSchema = z.object({
  oauth: z.object({ authorizeUrl: z.url(), tokenUrl: z.url(), revokeUrl: z.url() }),
  /** Where the fake Gmail listens, instead of gmail.googleapis.com. */
  gmailOrigin: z.url(),
  /** Where the fake model host listens and the tiny manifest to download from it, instead of Hugging Face. */
  models: z.object({ origin: z.url(), manifest: z.unknown() }).optional(),
});
export type E2eSeam = z.infer<typeof seamSchema>;

/** The fake servers a test points the app at, or undefined: always undefined in a build made without the seam. */
export const e2eSeam = (env: Readonly<Record<string, string | undefined>>): E2eSeam | undefined => {
  if (typeof __POCHIMAIL_E2E_SEAM__ === "undefined" || !__POCHIMAIL_E2E_SEAM__) return undefined;
  const raw = env.POCHIMAIL_E2E_SEAM;
  if (raw === undefined) return undefined;
  const parsed = seamSchema.safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : undefined;
};

/** What the worker's environment carries of the seam: the fake servers' addresses, or nothing in a build without the seam. */
export const e2eSeamEnv = (
  env: Readonly<Record<string, string | undefined>>,
): Record<string, string> => {
  if (typeof __POCHIMAIL_E2E_SEAM__ === "undefined" || !__POCHIMAIL_E2E_SEAM__) return {};
  const raw = env.POCHIMAIL_E2E_SEAM;
  return raw === undefined ? {} : { POCHIMAIL_E2E_SEAM: raw };
};

export const e2eSeamDefine = (env: {
  POCHIMAIL_E2E?: string | undefined;
}): Record<string, string> => ({
  __POCHIMAIL_E2E_SEAM__: JSON.stringify(env.POCHIMAIL_E2E === "1"),
});
