import { EMAIL_TYPES, emailTypeSchema } from "@pochimail/classification/model/email-type";
import { CLEANABLE_LABELS } from "@pochimail/cleanup/policies/labels";
import { MAILBOX_MONTHS, MONTH_FORMAT } from "@pochimail/cleanup/policies/mailbox-months";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

export const cleanableSchema = z
  .array(
    z.object({
      category: z.enum(CLEANABLE_LABELS),
      count,
      size: count,
    }),
  )
  .max(CLEANABLE_LABELS.length);

export const overviewQueries = {
  "overview.get": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({
      scanned: count,
      toReview: count,
      waiting: count,
      deadlines: count,
      important: count,
      oldestWaitingDays: count,
      cleanable: cleanableSchema,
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
    output: z.object({ received: count, archived: count, trashed: count, unsubscribed: count }),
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
