import { EMAIL_TYPES, emailTypeSchema } from "@pochimail/classification/model/email-type";
import { CLEANABLE_LABELS } from "@pochimail/cleanup/policies/labels";
import { MAILBOX_MONTHS, MONTH_FORMAT } from "@pochimail/cleanup/policies/mailbox-months";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The cleanable types, shared by the Overview and Review figures; counts only (ADR 0014). */
export const cleanableSchema = z
  .array(
    z.object({
      category: z.enum(CLEANABLE_LABELS),
      count,
      /** Combined size in bytes of the emails counted; 0 when the provider reported none. */
      size: count,
    }),
  )
  .max(CLEANABLE_LABELS.length);

/** The Overview's reads. Split from contract.ts to keep both files short. */
export const overviewQueries = {
  /** The Overview's figures, for every account or the one named; counts only, never content. */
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
      /** Action- and size-derived figures; sizes are bytes, counts only, never content. */
      figures: z.object({
        archived: count,
        savedCount: count,
        savedSize: count,
        deletableSize: count,
        unsubscribed: count,
        totalSize: count,
        /** Size of the mail still in the mailbox: neither archived nor in the Trash. */
        mailboxSize: count,
      }),
    }),
  },
  /**
   * The last seven days, for every account or the one named: emails received (by their stored date), and emails
   * archived or moved to Trash and senders left by actions that applied and were not undone. Counts only.
   */
  "overview.week": {
    input: z.object({ accountId: accountId.optional() }),
    output: z.object({ received: count, archived: count, trashed: count, unsubscribed: count }),
  },
  /**
   * The mailbox over time for the Your mailbox dashboard, for every account or the one named. `months` is the last
   * window, oldest first, ending with the current month; each type's `monthly` has one count per month of it.
   * `emails` and `handled` cover all the type's decided mail, whatever its age, so what arrived before the window is
   * `emails` minus the sum of `monthly`. `handled` is mail already archived or in the Trash. Every type is listed,
   * with zeros when it holds nothing.
   */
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
      /** One entry per account with stored mail: its classified emails (the count every figure uses) and the combined size in bytes of all it stores (0 when unknown). */
      accounts: z.array(z.object({ accountId, emails: count, size: count })).max(100),
    }),
  },
} as const;
