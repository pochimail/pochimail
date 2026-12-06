import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { REVIEW_FILTERS } from "@pochimail/cleanup/policies/review-filters";
import { SENDER_CONFIDENCES } from "@pochimail/cleanup/policies/sender-confidence";
import { SENDER_GROUP_SORTS } from "@pochimail/cleanup/ports/mailbox-facts";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

/** The Review lists' reads (#133): one row per sender, never an email. Split from contract.ts to keep both files short. */
export const REVIEW_PAGE_SIZE = 50;
/** Most senders a name lookup asks about at once: one page of either list. */
export const SENDER_NAMES_MAX = 50;
/** Most emails the actions on a sender's mail reach in one go (the apply, keep and move calls take as many). */
export const SENDER_MESSAGES_MAX = 20_000;
/** Most senders "every sure sender but these" may leave out: as many as a section can list. */
export const SECTION_EXCEPT_MAX = 20_000;
/** Weeks of a sender's volume chart. */
export const SENDER_VOLUME_WEEKS = 26;

const messageId = z.string().min(1).max(200);
const senderKey = z.string().max(200);
const confidence = z.enum(SENDER_CONFIDENCES);
const sectionTotals = z.object({
  senders: count,
  emails: count,
  sizeBytes: count.nullable(),
  /** Senders that offer an unsubscribe link and are not kept. */
  unsubscribable: count,
});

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
    input: z
      .object({
        accountIds: z.array(accountId).max(100),
        type: emailTypeSchema,
        sort: z.enum(SENDER_GROUP_SORTS).default("impact"),
        /** Fewer than a page, for the top senders of a type. */
        limit: z.number().int().min(1).max(REVIEW_PAGE_SIZE).optional(),
        /** Lists the senders of this one company instead of the companies. */
        domain: z.string().min(1).max(255).optional(),
        /** Only what a recommendation counted, by the Overview's rule; `total` is then that count. */
        review: z.enum(REVIEW_FILTERS).optional(),
        /**
         * Only the senders of this confidence: one group of a cleanup section. Never with `review`: a filter narrows the
         * mail a confidence is read from, so it would no longer be the sender's.
         */
        confidence: confidence.optional(),
        cursor: z.string().min(1).max(500).optional(),
      })
      .refine((input) => input.confidence === undefined || input.review === undefined),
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
            opened: count,
            /** How sure Pochi is: only `sure` is pre-picked; `protected` wins over `kept`, `kept` over the rest. */
            confidence,
            /** The emails an action reaches without asking (sure of their type, no protecting signal) and their size. */
            actionableEmails: count,
            actionableBytes: count.nullable(),
          }),
        )
        .max(REVIEW_PAGE_SIZE),
      nextCursor: z.string().nullable(),
      /** The worker's clock when it answered (ISO): how long a sender has waited is read against it, as the Overview's figures are. */
      asOf: z.string().max(40),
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
   * Senders, emails, bytes and unsubscribable senders of one type per confidence, from one aggregate: Pochi's line
   * and the plan bar of a cleanup section.
   */
  "review.section": {
    input: z.object({ accountIds: z.array(accountId).max(100), type: emailTypeSchema }),
    output: z.object({
      sure: sectionTotals,
      call: sectionTotals,
      kept: sectionTotals,
      protected: sectionTotals,
    }),
  },
  /**
   * The ids of the emails of these senders of one type, or of every `sure` sender but `except`, for the actions that
   * apply to a sender's emails. By confidence, and with `actionableOnly`, only mail sure of its type and with no
   * protecting signal. `more` is mail left past the cap: the caller acts on this batch and asks again.
   */
  "review.senderMessages": {
    input: z.union([
      z.object({
        accountId,
        type: emailTypeSchema,
        senderKeys: z
          .array(senderKey)
          .min(1)
          .max(REVIEW_PAGE_SIZE * 20),
        /** The recommendation the list was opened with: only the emails that list shows, so what is shown is what is acted on. */
        review: z.enum(REVIEW_FILTERS).optional(),
        actionableOnly: z.literal(true).optional(),
      }),
      z.object({
        accountId,
        type: emailTypeSchema,
        confidence: z.literal("sure"),
        except: z.array(senderKey).max(SECTION_EXCEPT_MAX),
      }),
    ]),
    output: z.object({
      messageIds: z.array(messageId).max(SENDER_MESSAGES_MAX),
      more: z.boolean(),
    }),
  },
  /** One sender's emails of one type per week, oldest first, over the last `SENDER_VOLUME_WEEKS` weeks. */
  "review.senderVolume": {
    input: z.object({ accountId, type: emailTypeSchema, senderKey }),
    output: z.object({ weeks: z.array(count).length(SENDER_VOLUME_WEEKS) }),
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
