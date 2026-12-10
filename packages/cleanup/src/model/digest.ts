import {
  accountIdSchema,
  messageIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";

export const digestSchema = z.object({
  schemaVersion,
  workspaceId: workspaceIdSchema,
  accountId: accountIdSchema,
  since: timestampSchema,
  generatedAt: timestampSchema,
  newMessageCount: z.int().nonnegative(),
  byCategory: z.partialRecord(z.string().min(1), z.int().positive()),
  attention: z.array(z.object({ messageId: messageIdSchema, kind: z.string().min(1) })),
});
export type Digest = z.infer<typeof digestSchema>;

export const digestFiguresSchema = z.object({
  archived: z.int().nonnegative(),
  saved: z.int().nonnegative(),
  unsubscribed: z.int().nonnegative(),
  generatedAt: timestampSchema.optional(),
});
export type DigestFigures = z.infer<typeof digestFiguresSchema>;
