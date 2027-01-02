import { z } from "zod";

/** A registrable domain: nothing a mail server's search could read as more than that. */
export const senderDomain = z
  .string()
  .max(253)
  .toLowerCase()
  .regex(
    /^(?=.{3,253}$)[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_-]*[\p{L}\p{M}\p{N}_])?(?:\.[\p{L}\p{N}_](?:[\p{L}\p{M}\p{N}_-]*[\p{L}\p{M}\p{N}_])?)+$/u,
  );
export const accountId = z.string().min(1).max(200);
export const count = z.number().int().nonnegative();
export const jobId = z.string().min(1).max(200);

export const SIGN_IN_LOSSES = ["auth-expired", "mail-access"] as const;

export const lostSignIn = {
  accountId,
  provider: z.string().min(1).max(320),
  reason: z.enum(SIGN_IN_LOSSES),
};

export const SCAN_FAILURES = [
  "offline",
  "rate-limited",
  "auth-expired",
  "provider-failed",
  "model-unavailable",
  "unknown",
] as const;
