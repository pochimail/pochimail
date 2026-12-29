import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SubjectMatches } from "@pochimail/mailbox/ports/mail-reader";

export function searchBySubject(
  messages: readonly IncomingMessage[],
  terms: readonly string[],
  page: string | null,
  pageSize: number,
): SubjectMatches {
  const found = messages.filter((m) =>
    terms.some((term) => m.subject.toLowerCase().includes(term)),
  );
  const start = Number(page ?? 0);
  const end = Math.min(start + pageSize, found.length);
  return {
    messages: structuredClone(found.slice(start, end)),
    next: end < found.length ? String(end) : null,
  };
}
