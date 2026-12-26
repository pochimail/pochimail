import { EMAIL_TYPES, emailTypeSchema } from "@pochimail/classification/model/email-type";
import { MAILBOX_MONTHS, MONTH_FORMAT } from "@pochimail/cleanup/policies/mailbox-months";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

export const overviewQueries = {
  "overview.ask": {
    input: z.object({ accountId: accountId.optional() }),
    output: z
      .object({
        accountId,
        senderHash: z.string().min(1).max(200),
        domain: z.string().min(1).max(255),
        messageId: z.string().min(1).max(200),
        emails: count,
        canUnsubscribe: z.boolean(),
      })
      .nullable(),
  },
  "overview.get": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      scanned: count,
      toReview: count,
      waiting: count,
      deadlines: count,
      important: count,
      oldestWaitingDays: count,
      figures: z.object({
        archived: count,
        savedCount: count,
        savedSize: count,
        deletableSize: count,
        unsubscribed: count,
        totalSize: count,
        mailboxSize: count,
      }),
    }),
  },
  "overview.week": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      received: count,
      archived: count,
      autoArchived: count,
      trashed: count,
      unsubscribed: count,
    }),
  },
  "overview.mailbox": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      months: z.array(z.string().regex(MONTH_FORMAT)).max(MAILBOX_MONTHS),
      types: z
        .array(
          z.object({
            type: emailTypeSchema,
            emails: count,
            handled: count,
            monthly: z.array(count).max(MAILBOX_MONTHS),
          }),
        )
        .max(EMAIL_TYPES.length),
      accounts: z.array(z.object({ accountId, emails: count, size: count })).max(100),
    }),
  },
} as const;
