import type { MessageId } from "@pochimail/kernel/ids";
import {
  accountIdSchema,
  emailAddressSchema,
  messageIdSchema,
  threadIdSchema,
  timestampSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";
import type { EmailType } from "./email-type.ts";
import type { SuspiciousFlag } from "./suspicious-flag.ts";

export const classifiableMessageSchema = z.object({
  id: messageIdSchema,
  accountId: accountIdSchema,
  threadId: threadIdSchema,
  from: emailAddressSchema,
  to: z.array(emailAddressSchema),
  subject: z.string(),
  snippet: z.string(),
  receivedAt: timestampSchema,
  hasListUnsubscribe: z.boolean(),
  opened: z.boolean(),
});
export type ClassifiableMessage = z.infer<typeof classifiableMessageSchema>;

export interface SignalFacts {
  readonly messageId: MessageId;
  readonly fromOwner: boolean | undefined;
  readonly suspicious?: SuspiciousFlag;
  readonly decision?: { readonly category: EmailType; readonly confidence: number };
  readonly storedCategory: string;
  readonly receivedAt: string;
  readonly opened: boolean;
  readonly lastInThread: boolean;
  readonly senderVip: boolean;
  readonly senderRepliedCount: number;
  readonly hasListUnsubscribe: boolean;
  readonly flagged?: boolean;
  readonly attachmentCount?: number;
}
