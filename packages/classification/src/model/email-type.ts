import { z } from "zod";

export const EMAIL_TYPES = [
  "personal",
  "transactional",
  "notification",
  "newsletter",
  "promotion",
] as const;
export const emailTypeSchema = z.enum(EMAIL_TYPES);
export type EmailType = z.infer<typeof emailTypeSchema>;
export const DEFAULT_EMAIL_TYPE: EmailType = "notification";
export const emailTypeOf = (message: { readonly category: string }): EmailType =>
  emailTypeSchema.parse(message.category);
