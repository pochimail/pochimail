import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { reasonCodeSchema } from "@pochimail/classification/model/reason-code";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The Review lists' read (#133). Split from contract.ts to keep both files short. */
export const REVIEW_PAGE_SIZE = 50;

export const reviewQueries = {
  /**
   * One page of the emails of one type, newest first, over the given accounts. `total` is the sidebar's count for the
   * same selection. Subjects and snippets are read from the provider on each call and travel to the screen in memory
   * only (ADR 0014); `offline` is the provider being unreachable: counts only.
   */
  "review.list": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      type: emailTypeSchema,
      cursor: z.string().min(1).max(500).optional(),
    }),
    output: z.discriminatedUnion("status", [
      z.object({
        status: z.literal("ok"),
        total: count,
        items: z
          .array(
            z.object({
              id: z.string().min(1).max(200),
              accountId,
              subject: z.string().max(2000),
              snippet: z.string().max(2000),
              sizeBytes: count.nullable(),
              /** The email carries a signal that protects it, or is people mail: it can be seen, never picked (ADR 0012). */
              protectedMail: z.boolean(),
              suspicious: z.boolean(),
              archived: z.boolean(),
              /** The sender was marked Keep: it is never unsubscribed from. */
              kept: z.boolean(),
              /** Why it is filed here, as a code only: the screen turns them into words (#288). `null`: an older decision. */
              explanation: z.object({ reason: reasonCodeSchema.nullable() }),
            }),
          )
          .max(REVIEW_PAGE_SIZE),
        nextCursor: z.string().nullable(),
      }),
      z.object({ status: z.literal("offline"), total: count }),
      z.object({ status: z.literal("failed"), total: count }),
    ]),
  },
} as const;
