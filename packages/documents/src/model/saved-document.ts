import {
  accountIdSchema,
  messageIdSchema,
  schemaVersion,
  timestampSchema,
  workspaceIdSchema,
} from "@pochimail/kernel/schemas";
import { z } from "zod";

/**
 * Where a saved attachment went, and the hash that spots the same file again (ADR 0014). No name and no
 * bytes: the file itself belongs to the person (ADR 0010).
 */
export const savedDocumentSchema = z.object({
  schemaVersion,
  workspaceId: workspaceIdSchema,
  accountId: accountIdSchema,
  messageId: messageIdSchema,
  /** The provider's id of the attachment's part in the message. */
  partId: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** The folder the person chose. */
  destination: z.string().min(1),
  /** Where the file is inside the destination; null for a file saved before folders were organized. */
  path: z.string().min(1).nullable(),
  /** The Tidy run that moved it, for undo. */
  tidyRun: z.string().min(1).nullable(),
  savedAt: timestampSchema,
});
export type SavedDocument = z.infer<typeof savedDocumentSchema>;

/** One id for a document in the list: the renderer hands it back to save it. */
export const documentId = (messageId: string, partId: string): string => `${messageId}/${partId}`;

export function parseDocumentId(id: string): { messageId: string; partId: string } | null {
  const at = id.indexOf("/");
  if (at <= 0 || at === id.length - 1) return null;
  return { messageId: id.slice(0, at), partId: id.slice(at + 1) };
}
