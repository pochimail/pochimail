import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { z } from "zod";
import { accountId, count, senderDomain } from "./schema-parts.ts";

export const mailboxQueries = {
  "mailbox.types": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.record(emailTypeSchema, z.number().int().nonnegative()),
  },
  "mailbox.arrivals": {
    input: z.object({
      windows: z.array(z.object({ accountId, since: z.number().int().nonnegative() })).max(100),
    }),
    output: z
      .array(
        z.object({
          accountId,
          types: z.record(emailTypeSchema, z.number().int().nonnegative()),
          unclassified: count,
        }),
      )
      .max(100),
  },
  "mailbox.unclassified": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: count,
  },
  /** Read from the provider when asked. Subjects are shown, never stored or logged. */
  "mail.fromSender": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      domain: senderDomain,
      cursor: z.string().max(8192).optional(),
    }),
    output: z.object({
      emails: z.array(
        z.object({
          accountId,
          messageId: z.string().min(1).max(200),
          subject: z.string(),
          receivedAt: z.iso.datetime(),
        }),
      ),
      nextCursor: z.string().max(8192).nullable(),
    }),
  },
  "mailbox.topics": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.array(z.object({ id: z.string().min(1), name: z.string().min(1), count })).max(500),
  },
} as const;
