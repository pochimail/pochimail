import {
  accountIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";
import { emailTypeSchema } from "./email-type.ts";

/**
 * What the person taught Pochi: mail from this sender is this type (ADR 0006 as amended by ADR 0014). The sender is a
 * keyed hash, never an address, and nothing about the mail is kept. The hash is the account's own, so the rule is too:
 * it goes when the account does. One rule per sender; a later correction replaces it.
 */
export const learnedRuleSchema = z.object({
  schemaVersion,
  workspaceId: workspaceIdSchema,
  accountId: accountIdSchema,
  senderHash: z.string().min(1),
  type: emailTypeSchema,
  source: z.literal("correction"),
  createdAt: timestampSchema,
});
export type LearnedRule = z.infer<typeof learnedRuleSchema>;
