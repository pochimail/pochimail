import {
  accountIdSchema,
  messageIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";

export const savedDocumentSchema = z.object({
  schemaVersion,
  workspaceId: workspaceIdSchema,
  accountId: accountIdSchema,
  messageId: messageIdSchema,
  partId: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  destination: z.string().min(1),
  path: z.string().min(1).nullable(),
  savedAt: timestampSchema,
});
export type SavedDocument = z.infer<typeof savedDocumentSchema>;

export const documentId = (messageId: string, partId: string): string => `${messageId}/${partId}`;

export function parseDocumentId(id: string): { messageId: string; partId: string } | null {
  const at = id.indexOf("/");
  if (at <= 0 || at === id.length - 1) return null;
  return { messageId: id.slice(0, at), partId: id.slice(at + 1) };
}
