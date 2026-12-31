import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { MailMatches } from "@pochimail/mailbox/ports/mail-reader";

const pageOf = (
  found: readonly IncomingMessage[],
  page: string | null,
  pageSize: number,
): MailMatches => {
  const start = Number(page ?? 0);
  const end = Math.min(start + pageSize, found.length);
  return {
    messages: structuredClone(found.slice(start, end)),
    next: end < found.length ? String(end) : null,
  };
};

export const searchBySubject = (
  messages: readonly IncomingMessage[],
  terms: readonly string[],
  page: string | null,
  pageSize: number,
): MailMatches =>
  pageOf(
    messages.filter((m) => terms.some((term) => m.subject.toLowerCase().includes(term))),
    page,
    pageSize,
  );

export const searchByDomain = (
  messages: readonly IncomingMessage[],
  domain: string,
  page: string | null,
  pageSize: number,
): MailMatches =>
  pageOf(
    messages.filter((m) => m.from.endsWith(domain)),
    page,
    pageSize,
  );
