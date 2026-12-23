import {
  accountIdSchema,
  messageIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";
import { emailTypeSchema } from "./email-type.ts";
import { confidenceSchema } from "./scores.ts";

export const DERIVED_SNIPPET_MAX_CHARS = 120;

export const derivedMessageSchema = z.object({
  schemaVersion,
  workspaceId: workspaceIdSchema,
  accountId: accountIdSchema,
  messageId: messageIdSchema,
  category: emailTypeSchema,
  reason: z.string().min(1),
  confidence: confidenceSchema,
  modelVersion: z.string().min(1),
  templateHash: z.string().min(1).optional(),
  embeddingRef: z.string().min(1).optional(),
  snippet: z.string().max(DERIVED_SNIPPET_MAX_CHARS),
  derivedAt: timestampSchema,
});
export type DerivedMessage = z.infer<typeof derivedMessageSchema>;
