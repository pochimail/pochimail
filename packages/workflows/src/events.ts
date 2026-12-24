import { accountEvents } from "@pochimail/accounts/events";
import { actionEvents } from "@pochimail/actions/events";
import { classificationEvents } from "@pochimail/classification/events";
import { cleanupEvents } from "@pochimail/cleanup/events";
import { documentEvents } from "@pochimail/documents/events";
import { ERROR_CODES } from "@pochimail/kernel/errors";
import { defineEvent } from "@pochimail/kernel/event-schema";
import { accountIdSchema, timestampSchema } from "@pochimail/kernel/schemas";
import { mailboxEvents } from "@pochimail/mailbox/events";
import { z } from "zod";

const count = z.number().int().nonnegative();

export const scanEvents = [
  defineEvent(
    "ScanProgressed",
    z.object({ accountId: accountIdSchema, processed: count, total: count.optional() }),
  ),
  defineEvent(
    "ScanCompleted",
    z.object({
      accountId: accountIdSchema,
      processed: count,
      startedAt: timestampSchema.optional(),
    }),
  ),
  defineEvent(
    "SyncCompleted",
    z.object({ accountId: accountIdSchema, stored: count, classified: count }),
  ),
  defineEvent(
    "ScanFailed",
    z.object({
      accountId: accountIdSchema,
      errorCode: z.enum(ERROR_CODES),
      resumeAt: timestampSchema.optional(),
    }),
  ),
] as const;

export const domainEventSchema = z.discriminatedUnion("type", [
  ...accountEvents,
  ...mailboxEvents,
  ...classificationEvents,
  ...cleanupEvents,
  ...actionEvents,
  ...documentEvents,
  ...scanEvents,
]);

export type DomainEvent = z.infer<typeof domainEventSchema>;
export type DomainEventType = DomainEvent["type"];
export type DomainEventOf<T extends DomainEventType> = Extract<DomainEvent, { type: T }>;

export function parseDomainEvent(input: unknown): DomainEvent | undefined {
  const parsed = domainEventSchema.safeParse(input);
  return parsed.success ? parsed.data : undefined;
}
