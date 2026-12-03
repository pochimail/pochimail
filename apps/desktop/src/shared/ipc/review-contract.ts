import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { REVIEW_FILTERS } from "@pochimail/cleanup/policies/review-filters";
import { SENDER_GROUP_SORTS } from "@pochimail/cleanup/ports/mailbox-facts";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The Review lists' reads (#133): one row per sender, never an email. Split from contract.ts to keep both files short. */
export const REVIEW_PAGE_SIZE = 50;
/** Most senders a name lookup asks about at once: one page of either list. */
export const SENDER_NAMES_MAX = 50;
/** Most emails the actions on a sender's mail reach in one go (the apply, keep and move calls take as many). */
export const SENDER_MESSAGES_MAX = 20_000;

const messageId = z.string().min(1).max(200);

export const reviewMutations = {
  /**
   * Reads the domain of senders that have none yet, from the provider, and stores it by sender (ADR 0014 addendum). A
   * call handles one batch; `indexed` is how many got a domain, so the caller repeats until it is 0.
   */
  "review.indexSenders": {
    input: z.object({ accountId }),
    output: z.object({ indexed: count }),
  },
} as const;

export const reviewQueries = {
  /**
   * One page of the senders of one type, newest mail first, over the given accounts, read from the store alone (no
   * provider call, so it answers at once). `total` is the sidebar's email count for the same selection. A sender is
   * `protectedMail` when its type is people mail or one of its emails carries a protecting signal: it can be seen,
   * never picked (ADR 0012). `messageId` is the sender's newest email, the one a name is read from.
   */
  "review.senders": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      type: emailTypeSchema,
      sort: z.enum(SENDER_GROUP_SORTS).default("impact"),
      /** Fewer than a page, for the top senders of a type. */
      limit: z.number().int().min(1).max(REVIEW_PAGE_SIZE).optional(),
      /** Lists the senders of this one company instead of the companies. */
      domain: z.string().min(1).max(255).optional(),
      /** Only what a recommendation counted, by the Overview's rule; `total` is then that count. */
      review: z.enum(REVIEW_FILTERS).optional(),
      cursor: z.string().min(1).max(500).optional(),
    }),
    output: z.object({
      total: count,
      items: z
        .array(
          z.object({
            accountId,
            /** `d:<domain>` for a company, `s:<keyed digest>` for one sender: it names the group to the actions and never reveals an address (ADR 0014). */
            senderKey: z.string().max(300),
            /** The company, when known: shown at once, before any name has been read. */
            domain: z.string().max(255).nullable(),
            /** How many addresses the group holds. */
            senders: count,
            messageId,
            emails: count,
            firstAt: z.string().max(40),
            lastAt: z.string().max(40),
            sizeBytes: count.nullable(),
            /** The whole type is people mail: it can be seen, never picked (ADR 0012). */
            protectedMail: z.boolean(),
            /** Part of the group is protected by a signal: the actions skip that part and say so. */
            hasProtected: z.boolean(),
            suspicious: z.boolean(),
            /** The sender was marked Keep: it is never unsubscribed from. */
            kept: z.boolean(),
            canUnsubscribe: z.boolean(),
          }),
        )
        .max(REVIEW_PAGE_SIZE),
      nextCursor: z.string().nullable(),
    }),
  },
  /** Senders, emails and unsubscribable senders per type: the header strip, the tabs and the All bands. */
  "review.summary": {
    input: z.object({ accountIds: z.array(accountId).max(100) }),
    output: z.object({
      types: z.array(
        z.object({ type: emailTypeSchema, senders: count, emails: count, canUnsubscribe: count }),
      ),
    }),
  },
  /**
   * The ids of the emails of these senders of one type, for the actions that apply to a sender's emails. Protected
   * mail is still refused by the action itself, from the stored signals, never by the screen.
   */
  "review.senderMessages": {
    input: z.object({
      accountId,
      type: emailTypeSchema,
      senderKeys: z
        .array(z.string().max(200))
        .min(1)
        .max(REVIEW_PAGE_SIZE * 20),
      /** The recommendation the list was opened with: only the emails that list shows, so what is shown is what is acted on. */
      review: z.enum(REVIEW_FILTERS).optional(),
    }),
    output: z.object({ messageIds: z.array(messageId).max(SENDER_MESSAGES_MAX) }),
  },
  /**
   * Who sent these emails: a display name, else a domain, read from the provider on each call and held in memory only
   * (ADR 0014). Never a subject or a snippet. `offline` is the provider being unreachable.
   */
  "review.senderNames": {
    input: z.object({ accountId, messageIds: z.array(messageId).min(1).max(SENDER_NAMES_MAX) }),
    output: z.discriminatedUnion("status", [
      z.object({
        status: z.literal("ok"),
        names: z.array(z.object({ messageId, name: z.string().max(500) })).max(SENDER_NAMES_MAX),
      }),
      z.object({ status: z.literal("offline") }),
      z.object({ status: z.literal("failed") }),
    ]),
  },
} as const;
