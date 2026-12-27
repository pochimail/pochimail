import { z } from "zod";

declare const __POCHIMAIL_E2E_SEAM__: boolean | undefined;

const seamSchema = z.object({
  oauth: z.object({ authorizeUrl: z.url(), tokenUrl: z.url(), revokeUrl: z.url() }),
  gmailOrigin: z.url(),
  imapCa: z.string().optional(),
  models: z.object({ origin: z.url(), manifest: z.unknown() }).optional(),
});
export type E2eSeam = z.infer<typeof seamSchema>;

export const e2eSeam = (env: Readonly<Record<string, string | undefined>>): E2eSeam | undefined => {
  if (typeof __POCHIMAIL_E2E_SEAM__ === "undefined" || !__POCHIMAIL_E2E_SEAM__) return undefined;
  const raw = env.POCHIMAIL_E2E_SEAM;
  if (raw === undefined) return undefined;
  const parsed = seamSchema.safeParse(JSON.parse(raw));
  return parsed.success ? parsed.data : undefined;
};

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
