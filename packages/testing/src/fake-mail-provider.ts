import type { Command } from "@pochimail/actions/model/action";
import type { AppliedCommand, MailProviderError } from "@pochimail/actions/ports/mail-commands";
import { Cancelled, Offline, type ProviderError, RateLimited } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import type { SyncCursor } from "@pochimail/mailbox/ports/mail-reader";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { flaggedPageOf } from "./fake-flagged.ts";
import { searchByDomain, searchBySubject } from "./fake-subject-search.ts";

export interface FakeMailProvider extends MailProvider {
  readonly faults: Faults<ProviderError>;
  deliver(...messages: IncomingMessage[]): void;
  appliedCommands(): readonly Command[];
  simulateOffline(): void;
  simulateRateLimit(retryAfterMs?: number): void;
}

const INVERSE: Record<Command["kind"], Command["kind"] | null> = {
  archive: "unarchive",
  unarchive: "archive",
  "apply-label": "remove-label",
  "remove-label": "apply-label",
  "mark-handled": "unmark-handled",
  "unmark-handled": "mark-handled",
  trash: "untrash",
  untrash: "trash",
  unsubscribe: null,
};

export function createFakeMailProvider(options: { pageSize?: number } = {}): FakeMailProvider {
  const mailbox: IncomingMessage[] = [];
  const applied: Command[] = [];
  const faults = createFaults<ProviderError>();
  const pageSize = options.pageSize ?? 50;
  const SCOPE = "inbox";

  const gate = (signal: { aborted: boolean }) => (signal.aborted ? new Cancelled() : faults.take());

  return {
    faults,
    deliver: (...messages) => void mailbox.push(...structuredClone(messages)),
    appliedCommands: () => structuredClone(applied),
    simulateOffline: () => faults.failWith(new Offline()),
    simulateRateLimit: (retryAfterMs) =>
      faults.failWith(new RateLimited(retryAfterMs === undefined ? {} : { retryAfterMs })),
    async sync(cursor, signal) {
      const failure = gate(signal);
      if (failure) return err(failure as MailProviderError);
      const start = cursor === null ? 0 : Number(cursor.token);
      const end = Math.min(start + pageSize, mailbox.length);
      const nextCursor: SyncCursor = { scope: SCOPE, token: String(end) };
      return ok({
        messages: structuredClone(mailbox.slice(start, end)),
        nextCursor,
        hasMore: end < mailbox.length,
        restarted: false,
      });
    },
    async searchSubjects(terms, page, signal) {
      const failure = gate(signal);
      if (failure) return err(failure as MailProviderError);
      return ok(searchBySubject(mailbox, terms, page, pageSize));
    },
    async searchSender(domain, page, signal) {
      const failure = gate(signal);
      if (failure) return err(failure as MailProviderError);
      return ok(searchByDomain(mailbox, domain, page, pageSize));
    },
    async fetchMessages(ids, signal) {
      const failure = gate(signal);
      if (failure) return err(failure as MailProviderError);
      return ok(structuredClone(mailbox.filter((m) => ids.includes(m.id))));
    },
    async messageLink(id, signal) {
      const failure = gate(signal);
      if (failure) return err(failure as MailProviderError);
      return ok({ messageId: `<${id}@fake.example>` });
    },
    async flaggedIds(page, signal) {
      const failure = gate(signal);
      if (failure) return err(failure as MailProviderError);
      return ok(flaggedPageOf(mailbox, page, pageSize));
    },
    async applyCommands(commands, signal) {
      const failure = gate(signal);
      if (failure) return err(failure as MailProviderError);
      const out: AppliedCommand[] = commands.map((command) => {
        applied.push(structuredClone(command));
        const kind = INVERSE[command.kind];
        return { command, inverse: kind === null ? null : { ...command, kind } };
      });
      return ok(out);
    },
  };
}
