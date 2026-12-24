import { z } from "zod";
import { GMAIL_HOST, gmailAccountSchema } from "./gmail-search.ts";

export const gmailMessageIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);

export const gmailMessageSchema = z.object({
  account: gmailAccountSchema,
  messageId: gmailMessageIdSchema,
});
export type GmailMessage = z.infer<typeof gmailMessageSchema>;

export const gmailMessageUrl = ({ account, messageId }: GmailMessage): string =>
  `https://${GMAIL_HOST}/mail/u/${encodeURIComponent(account)}/#all/${encodeURIComponent(messageId)}`;
