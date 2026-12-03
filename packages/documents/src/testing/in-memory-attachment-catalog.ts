import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { AttachmentRecord } from "../model/attachment-record.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";

export interface InMemoryAttachmentCatalog extends AttachmentCatalog {
  readonly faults: Faults<StorageError>;
}

/**
 * A catalog with the messages given up front: which have a document, when each arrived and from which domain.
 * Enough for the use cases; the SQL grouping and paging are checked on the real database.
 */
export function createInMemoryAttachmentCatalog(
  messages: readonly {
    readonly accountId: AccountId;
    readonly messageId: string;
    readonly receivedAt: string;
    readonly domain: string | null;
  }[] = [],
): InMemoryAttachmentCatalog {
  const faults = createFaults<StorageError>();
  const records: (AttachmentRecord & { sha256: string | null })[] = [];
  const read = new Set<string>();
  const factsOf = (accountId: string, messageId: string) =>
    messages.find((m) => m.accountId === accountId && m.messageId === messageId);
  const filed = (r: AttachmentRecord) => ({
    ...r,
    sha256:
      records.find((s) => s.messageId === r.messageId && s.partId === r.partId)?.sha256 ?? null,
  });
  return {
    faults,
    async record(_ws, accountId, messageIds, added) {
      const failure = faults.take();
      if (failure) return err(failure);
      for (const record of added) {
        const at = records.findIndex(
          (r) => r.messageId === record.messageId && r.partId === record.partId,
        );
        records[at < 0 ? records.length : at] = filed(record);
      }
      for (const id of messageIds) read.add(`${accountId}/${id}`);
      return ok(undefined);
    },
    async unread(_ws, accountId, limit) {
      return ok(
        messages
          .filter((m) => m.accountId === accountId && !read.has(`${accountId}/${m.messageId}`))
          .slice(0, limit)
          .map((m) => m.messageId as never),
      );
    },
    async setHash(_ws, _accountId, messageId, partId, sha256) {
      const failure = faults.take();
      if (failure) return err(failure);
      for (const r of records)
        if (r.messageId === messageId && r.partId === partId) r.sha256 = sha256;
      return ok(undefined);
    },
    async files(_ws, filter, { offset, limit }) {
      const found = records
        .filter(
          (r) =>
            filter.accountIds.includes(r.accountId) && (filter.kinds?.includes(r.kind) ?? true),
        )
        .flatMap((r) => {
          const facts = factsOf(r.accountId, r.messageId);
          if (
            facts === undefined ||
            (filter.domain !== undefined && facts.domain !== filter.domain)
          )
            return [];
          if (filter.datePrefix !== undefined && !facts.receivedAt.startsWith(filter.datePrefix))
            return [];
          const copies =
            r.sha256 === null ? 1 : records.filter((o) => o.sha256 === r.sha256).length;
          return [{ ...r, receivedAt: facts.receivedAt, domain: facts.domain, copies }];
        })
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      return ok(found.slice(offset, offset + limit));
    },
    async groups(_ws, _by, _filter, _page) {
      return ok([]);
    },
    async duplicates() {
      return ok([]);
    },
    async factsOf(_ws, accountId, messageId, partId) {
      const facts = factsOf(accountId, messageId);
      const record = records.find((r) => r.messageId === messageId && r.partId === partId);
      return ok(
        facts === undefined
          ? null
          : {
              domain: facts.domain,
              receivedAt: facts.receivedAt,
              mimeType: record?.mimeType ?? null,
            },
      );
    },
  };
}
