import {
  accountIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";
import { emailTypeSchema } from "./email-type.ts";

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
