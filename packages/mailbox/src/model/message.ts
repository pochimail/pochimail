import {
  accountIdSchema,
  emailAddressSchema,
  messageIdSchema,
  schemaVersion,
  threadIdSchema,
  timestampSchema,
  topicIdSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";
import { accountEventKindSchema } from "../policies/account-event.ts";

export const incomingMessageSchema = z.object({
  schemaVersion,
  id: messageIdSchema,
  workspaceId: workspaceIdSchema,
  accountId: accountIdSchema,
  threadId: threadIdSchema,
  from: emailAddressSchema,
  to: z.array(emailAddressSchema),
  subject: z.string(),
  snippet: z.string(),
  accountEvent: accountEventKindSchema.optional(),
  receivedAt: timestampSchema,
  hasListUnsubscribe: z.boolean(),
  hasOneClickUnsubscribe: z.boolean().optional(),
  opened: z.boolean(),
  flagged: z.boolean().optional(),
  /** Where the provider holds it; absent when the provider was not asked. */
  outOfInbox: z.boolean().optional(),
  trashed: z.boolean().optional(),
  size: z.int().nonnegative().optional(),
  savedCount: z.int().nonnegative().optional(),
  savedSize: z.int().nonnegative().optional(),
  topicIds: z.array(topicIdSchema),
  suspicious: z
    .object({
      reasons: z.array(z.string().min(1)).min(1),
      confidence: z.number().min(0).max(1),
    })
    .optional(),
});
export type IncomingMessage = z.infer<typeof incomingMessageSchema>;

export const messageSchema = incomingMessageSchema.extend({
  category: z.string(),
  senderHash: z.string(),
  archived: z.boolean().optional(),
});
export type Message = z.infer<typeof messageSchema>;
