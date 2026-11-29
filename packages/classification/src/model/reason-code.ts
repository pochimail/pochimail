import { z } from "zod";
import { EMAIL_TYPES } from "./email-type.ts";

/**
 * The closed set of reasons a decision can carry (ADR 0016). Every code has a message in every language, so a reason is
 * explained in words without ever naming a sender, address or subject (ADR 0014). `learned` is the user's own correction.
 */
export const REASON_CODES = [
  "rules.transactional-sender",
  "rules.promotion-sender",
  "rules.newsletter-sender",
  "rules.notification-sender",
  "rules.automated-sender",
  "rules.bulk-headers",
  "rules.person-sender",
  "rules.unsure",
  ...EMAIL_TYPES.map((type) => `heads.${type}` as const),
  "learned",
] as const;
export const reasonCodeSchema = z.enum(REASON_CODES);
export type ReasonCode = z.infer<typeof reasonCodeSchema>;

/**
 * The code in a stored reason: a decision's reasons are joined with "; ", and only the first known code counts. Older
 * or free-text reasons are not codes, and read as `undefined`.
 */
export const reasonCodeOf = (stored: string): ReasonCode | undefined => {
  for (const part of stored.split(";")) {
    const parsed = reasonCodeSchema.safeParse(part.trim());
    if (parsed.success) return parsed.data;
  }
  return undefined;
};
