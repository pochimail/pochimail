import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { type IncomingMessage, incomingMessageSchema } from "../model/message.ts";

export const MAX_SNIPPET_CHARS = 200;

export function sanitizeIncoming(
  message: IncomingMessage,
  request: { readonly workspaceId: WorkspaceId; readonly accountId: AccountId },
): IncomingMessage[] {
  const parsed = incomingMessageSchema.safeParse(message);
  if (!parsed.success) return [];
  const m = parsed.data;
  if (m.workspaceId !== request.workspaceId || m.accountId !== request.accountId) return [];
  return [{ ...m, snippet: m.snippet.slice(0, MAX_SNIPPET_CHARS) }];
}
