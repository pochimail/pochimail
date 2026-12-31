import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { FlaggedIds } from "@pochimail/mailbox/ports/mail-reader";

export function flaggedPageOf(
  messages: readonly IncomingMessage[],
  page: string | null,
  pageSize: number,
): FlaggedIds {
  const ids = messages.filter((m) => m.flagged === true).map((m) => m.id);
  const start = Number(page ?? 0);
  const end = Math.min(start + pageSize, ids.length);
  return { ids: ids.slice(start, end), next: end < ids.length ? String(end) : null };
}
