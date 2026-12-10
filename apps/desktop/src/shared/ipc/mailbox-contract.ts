import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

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
  "mailbox.topics": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.array(z.object({ id: z.string().min(1), name: z.string().min(1), count })).max(500),
  },
} as const;
