import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { REVIEW_FILTERS } from "@pochimail/cleanup/policies/review-filters";
import { SENDER_CONFIDENCES } from "@pochimail/cleanup/policies/sender-confidence";
import { SENDER_GROUP_SORTS } from "@pochimail/cleanup/ports/mailbox-facts";
import { z } from "zod";
import { accountId, count } from "./schema-parts.ts";

export const REVIEW_PAGE_SIZE = 50;
export const SENDER_NAMES_MAX = 50;
export const SENDER_MESSAGES_MAX = 20_000;
export const SECTION_EXCEPT_MAX = 20_000;
export const SENDER_VOLUME_WEEKS = 26;

const messageId = z.string().min(1).max(200);
const senderKey = z.string().max(200);
const confidence = z.enum(SENDER_CONFIDENCES);
const sectionTotals = z.object({
  senders: count,
  emails: count,
  sizeBytes: count.nullable(),
  unsubscribable: count,
  archivableSenders: count,
  archivableEmails: count,
  archivableBytes: count.nullable(),
});

export const reviewMutations = {
  "review.indexSenders": {
    input: z.object({ accountId }),
    output: z.object({ indexed: count }),
  },
} as const;

export const reviewQueries = {
  "review.senders": {
    input: z
      .object({
        accountIds: z.array(accountId).max(100),
        type: emailTypeSchema,
        sort: z.enum(SENDER_GROUP_SORTS).default("impact"),
        limit: z.number().int().min(1).max(REVIEW_PAGE_SIZE).optional(),
        domain: z.string().min(1).max(255).optional(),
        review: z.enum(REVIEW_FILTERS).optional(),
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
            senderKey: z.string().max(300),
            domain: z.string().max(255).nullable(),
            senders: count,
            messageId,
            emails: count,
            firstAt: z.string().max(40),
            lastAt: z.string().max(40),
            sizeBytes: count.nullable(),
            protectedMail: z.boolean(),
            hasProtected: z.boolean(),
            suspicious: z.boolean(),
            kept: z.boolean(),
            canUnsubscribe: z.boolean(),
            opened: count,
            confidence,
            actionableEmails: count,
            actionableBytes: count.nullable(),
            archivableEmails: count,
            archivableBytes: count.nullable(),
          }),
        )
        .max(REVIEW_PAGE_SIZE),
      nextCursor: z.string().nullable(),
      asOf: z.string().max(40),
    }),
  },
  "review.section": {
    input: z.object({
      accountIds: z.array(accountId).max(100),
      type: emailTypeSchema,
      except: z.array(z.object({ accountId, senderKey })).max(SECTION_EXCEPT_MAX).optional(),
    }),
    output: z.object({
      sure: sectionTotals,
      call: sectionTotals,
      kept: sectionTotals,
      protected: sectionTotals,
    }),
  },
  "review.senderMessages": {
    input: z.union([
      z.object({
        accountId,
        type: emailTypeSchema,
        senderKeys: z
          .array(senderKey)
          .min(1)
          .max(REVIEW_PAGE_SIZE * 20),
        review: z.enum(REVIEW_FILTERS).optional(),
        actionableOnly: z.literal(true).optional(),
        inboxOnly: z.literal(true).optional(),
      }),
      z.object({
        accountId,
        type: emailTypeSchema,
        confidence: z.literal("sure"),
        except: z.array(senderKey).max(SECTION_EXCEPT_MAX),
        inboxOnly: z.literal(true).optional(),
      }),
    ]),
    output: z.object({
      messageIds: z.array(messageId).max(SENDER_MESSAGES_MAX),
      more: z.boolean(),
    }),
  },
  "review.senderVolume": {
    input: z.object({ accountId, type: emailTypeSchema, senderKey }),
    output: z.object({ weeks: z.array(count).length(SENDER_VOLUME_WEEKS) }),
  },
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
