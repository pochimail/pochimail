import { emailTypeSchema } from "@pochimail/classification/model/email-type";
import { z } from "zod";

const accountId = z.string().min(1).max(200);
const count = z.number().int().nonnegative();
const batchId = z.string().min(1).max(200);
const actionId = z.string().min(1).max(200);

export const ACTIVITY_PAGE_SIZE = 50;
export const UNDO_SENDERS_MAX = 1_000;
export const ACTIVITY_SHOWS = ["archive", "trash", "unsubscribe"] as const;
export const ROW_SENDERS = 2;

const senders = z
  .array(z.object({ accountId, senderKey: z.string().max(200) }))
  .min(1)
  .max(UNDO_SENDERS_MAX);

export const FOLLOWED_REASONS = ["stillWrites", "noUnsubscribe", "failed"] as const;
const APPLY_KINDS = ["archive", "trash", "label", "unsubscribe"] as const;
const ENTRY_KINDS = ["archive", "unarchive", "trash", "untrash", "unsubscribe", "other"] as const;
const ENTRY_OUTCOMES = [
  "applied",
  "partial",
  "undone",
  "failed",
  "refused",
  "pending",
  "cancelled",
] as const;
// "cancellable": a pending move that certainly never left this device.
const UNDO_STATES = ["available", "irreversible", "unavailable", "cancellable"] as const;

const detailPage = {
  accountIds: z.array(accountId).max(100).optional(),
  limit: z.number().int().min(1).max(200).optional(),
  cursor: z.string().min(1).max(200).optional(),
};

export const cleanupQueries = {
  "cleanup.suggestions": {
    input: z.object({ accountIds: z.array(accountId).max(100).optional() }),
    output: z
      .array(
        z.object({
          id: z.string().min(1).max(400),
          accountId,
          kind: z.enum(["archive", "unsubscribe"]),
          messageCount: count,
          confidence: z.number().min(0).max(1),
          reasons: z.array(z.string().min(1).max(200)).max(20),
        }),
      )
      .max(10_000),
  },
  "cleanup.followedSenders": {
    input: z.object({ accountIds: z.array(accountId).max(100).optional() }),
    output: z.object({
      senders: z
        .array(
          z.object({
            accountId,
            senderHash: z.string().min(1).max(200),
            domain: z.string().max(255),
            reason: z.enum(FOLLOWED_REASONS),
            justStarted: z.boolean(),
          }),
        )
        .max(10_000),
    }),
  },
  "activity.list": {
    input: z.object({
      accountIds: z.array(accountId).max(100).optional(),
      show: z.enum(ACTIVITY_SHOWS).optional(),
      limit: z.number().int().min(1).max(200).optional(),
      cursor: z.string().min(1).max(200).optional(),
    }),
    output: z.object({
      entries: z
        .array(
          z.object({
            actionId,
            batchId: batchId.optional(),
            kind: z.enum(ENTRY_KINDS),
            messageCount: count,
            changedCount: count,
            unsubscribed: count,
            accounts: count,
            restored: count,
            senders: z.object({
              total: count,
              first: z
                .array(
                  z.object({
                    accountId,
                    messageId: z.string().min(1).max(200),
                    domain: z.string().max(255).nullable(),
                  }),
                )
                .max(ROW_SENDERS),
            }),
            automatic: z.boolean(),
            outcome: z.enum(ENTRY_OUTCOMES),
            undoFailed: z.boolean(),
            at: z.iso.datetime(),
            undo: z.enum(UNDO_STATES),
          }),
        )
        .max(200),
      nextCursor: z.string().nullable(),
      counts: z.object({ archive: count, trash: count, unsubscribe: count }),
    }),
  },
  "activity.detail": {
    input: z.union([
      z.object({ batchId, ...detailPage }).strict(),
      z.object({ actionId, ...detailPage }).strict(),
    ]),
    output: z.object({
      senders: z
        .array(
          z.object({
            accountId,
            senderKey: z.string().max(200),
            messageId: z.string().min(1).max(200),
            domain: z.string().max(255).nullable(),
            emails: count,
            undone: count,
            unsubscribed: z.boolean(),
            undo: z.enum(UNDO_STATES),
          }),
        )
        .max(200),
      nextCursor: z.string().nullable(),
    }),
  },
  "activity.started": {
    input: z.object({ accountIds: z.array(accountId).max(100).optional() }),
    output: z.object({ started: z.boolean() }),
  },
} as const;

export const cleanupMutations = {
  "cleanup.propose": {
    input: z.object({ accountId }),
    output: z.object({ created: count }),
  },
  "cleanup.apply": {
    input: z
      .object({
        accountId,
        kind: z.enum(APPLY_KINDS),
        messageIds: z.array(z.string().min(1).max(200)).min(1).max(20_000),
        suggestionId: z.string().min(1).max(400).optional(),
        batchId: batchId.optional(),
        label: z.string().min(1).max(100).optional(),
        confirmed: z.literal(true),
        includeProtected: z.literal(true).optional(),
      })
      .refine((input) => (input.kind === "label") === (input.label !== undefined)),
    output: z.object({ batchId, applied: count, queued: count, refused: count, failed: count }),
  },
  "cleanup.acceptSender": {
    input: z.object({ accountId, senderHash: z.string().min(1).max(200) }),
    output: z.object({
      status: z.enum(["unsubscribed", "failed", "archived", "offline", "gone"]),
      emails: count,
      /** Approved, but waiting for the connection. */
      waiting: count.optional(),
      batchId: batchId.optional(),
    }),
  },
  "cleanup.stopSender": {
    input: z.object({ accountId, senderHash: z.string().min(1).max(200) }),
    output: z.object({ stopped: z.boolean() }),
  },
  "cleanup.keep": {
    input: z.object({
      accountId,
      messageIds: z.array(z.string().min(1).max(200)).min(1).max(20_000),
    }),
    output: z.object({ kept: count }),
  },
  "cleanup.unkeep": {
    input: z.object({ accountId, senderKey: z.string().min(3).max(400) }),
    output: z.void(),
  },
  "cleanup.retype": {
    input: z.object({
      accountId,
      messageIds: z.array(z.string().min(1).max(200)).min(1).max(20_000),
      type: emailTypeSchema,
    }),
    output: z.object({
      moved: count,
      previous: z.array(
        z.object({ type: emailTypeSchema, messageIds: z.array(z.string().min(1).max(200)) }),
      ),
    }),
  },
  "cleanup.cancel": {
    input: z.union([z.object({ batchId }).strict(), z.object({ actionId }).strict()]),
    output: z.object({ cancelled: count, kept: count }),
  },
  "cleanup.undo": {
    input: z.union([
      z
        .object({
          batchId,
          accountIds: z.array(accountId).max(100).optional(),
          senders: senders.optional(),
        })
        .strict(),
      z.object({ actionId, senders: senders.optional() }).strict(),
    ]),
    output: z.object({
      undone: count,
      alreadyUndone: count,
      irreversible: count,
      notApplied: count,
      failed: count,
      emailsUndone: count,
      emailsRemaining: count,
    }),
  },
} as const;
