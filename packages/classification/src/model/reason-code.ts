import { z } from "zod";
import { EMAIL_TYPES } from "./email-type.ts";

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

export const reasonCodeOf = (stored: string): ReasonCode | undefined => {
  for (const part of stored.split(";")) {
    const parsed = reasonCodeSchema.safeParse(part.trim());
    if (parsed.success) return parsed.data;
  }
  return undefined;
};
