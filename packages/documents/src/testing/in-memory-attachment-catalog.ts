import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import type { AttachmentRecord } from "../model/attachment-record.ts";
import type { DocumentKind } from "../model/document-kind.ts";
import { documentId } from "../model/saved-document.ts";
import {
  type AttachmentCatalog,
  type CatalogFilter,
  type CatalogIssuer,
  type FileCursor,
  OTHER_TYPES,
  type OtherType,
} from "../ports/attachment-catalog.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";
import { createInMemorySavedDocumentStore } from "./in-memory-saved-document-store.ts";

export interface CatalogMessage {
  readonly accountId: AccountId;
  readonly messageId: string;
  readonly receivedAt: string;
  readonly domain: string | null;
}

export interface InMemoryAttachmentCatalog extends AttachmentCatalog {
  readonly faults: Faults<StorageError>;
  /** A message with a document, as if the scan had found it: unread until it is recorded. */
  addMessage(message: CatalogMessage): void;
}

const MONTHS = 12;

type StoredRecord = AttachmentRecord & { sha256: string | null; hiddenAt: string | null };

interface Row {
  readonly record: StoredRecord;
  readonly message: CatalogMessage;
  readonly saved: boolean;
}

const recordKey = (accountId: string, messageId: string, partId: string) =>
  `${accountId}/${messageId}/${partId}`;

const savedKey = (accountId: string, messageId: string, partId: string) =>
  `${accountId}/${documentId(messageId, partId)}`;

const matches = (filter: CatalogFilter, { record, message, saved }: Row): boolean =>
  record.hiddenAt === null &&
  filter.accountIds.includes(record.accountId) &&
  (filter.documentKinds?.includes(record.documentKind) ?? true) &&
  (filter.domain === undefined || (message.domain ?? "") === filter.domain) &&
  (filter.datePrefix === undefined || message.receivedAt.startsWith(filter.datePrefix)) &&
  !(filter.unsaved === true && saved);

/** The catalog's order, compared by code unit like SQLite: newest first, then account, message and part. */
const byCatalogOrder = (a: FileCursor, b: FileCursor): number => {
  const keys: readonly [string, string][] = [
    [b.receivedAt, a.receivedAt],
    [a.accountId, b.accountId],
    [a.messageId, b.messageId],
    [a.partId, b.partId],
  ];
  for (const [x, y] of keys) if (x !== y) return x < y ? -1 : 1;
  return 0;
};

const cursorOf = ({ record, message }: Row): FileCursor => ({
  ...record,
  receivedAt: message.receivedAt,
});

const isSmallPicture = (record: AttachmentRecord, smallBelow: number) =>
  record.kind === "image" && record.sizeBytes < smallBelow;

const newestFirst = (rows: Row[]) => rows.sort((a, b) => byCatalogOrder(cursorOf(a), cursorOf(b)));

const issuerOf = (domain: string, rows: readonly [Row, ...Row[]]): CatalogIssuer => {
  const months = Array.from({ length: MONTHS }, (_, month) => {
    const inMonth = rows.filter(
      ({ message }) => Number(message.receivedAt.slice(5, 7)) === month + 1,
    );
    return { count: inMonth.length, saved: inMonth.filter((row) => row.saved).length };
  });
  const [newest] = rows;
  const preview = rows.find((row) => row.saved && row.record.kind === "image");
  return {
    domain,
    count: rows.length,
    saved: months.reduce((total, month) => total + month.saved, 0),
    bytes: rows.reduce((total, row) => total + row.record.sizeBytes, 0),
    months,
    newest: { accountId: newest.record.accountId, messageId: newest.record.messageId },
    preview:
      preview === undefined
        ? null
        : {
            accountId: preview.record.accountId,
            id: documentId(preview.record.messageId, preview.record.partId),
          },
  };
};

/** Enough for the use cases and the contract suite; the SQL runs against the real database. What is saved is read from `saved`, as the database joins it. */
export function createInMemoryAttachmentCatalog(
  initial: readonly CatalogMessage[] = [],
  saved: Pick<SavedDocumentStore, "savedFrom"> = createInMemorySavedDocumentStore(),
): InMemoryAttachmentCatalog {
  const faults = createFaults<StorageError>();
  const messageKey = (accountId: string, messageId: string) => `${accountId}/${messageId}`;
  const messages = new Map(initial.map((m) => [messageKey(m.accountId, m.messageId), m]));
  const records = new Map<string, StoredRecord>();
  const read = new Set<string>();

  const savedKeys = async (ws: WorkspaceId): Promise<ReadonlySet<string>> => {
    const keys = new Set<string>();
    for (const accountId of new Set([...records.values()].map((r) => r.accountId))) {
      const ids = [...records.values()]
        .filter((r) => r.accountId === accountId)
        .map((r) => r.messageId);
      const found = await saved.savedFrom(ws, accountId, ids);
      if (found.ok) for (const id of found.value) keys.add(`${accountId}/${id}`);
    }
    return keys;
  };
  const match = async (ws: WorkspaceId, filter: CatalogFilter): Promise<Row[]> => {
    const keys = await savedKeys(ws);
    return [...records.values()]
      .flatMap((record) => {
        const message = messages.get(messageKey(record.accountId, record.messageId));
        if (message === undefined) return [];
        return [
          {
            record,
            message,
            saved: keys.has(savedKey(record.accountId, record.messageId, record.partId)),
          },
        ];
      })
      .filter((row) => matches(filter, row));
  };
  const unread = (accountIds: readonly AccountId[]) =>
    [...messages.values()].filter(
      (m) => accountIds.includes(m.accountId) && !read.has(messageKey(m.accountId, m.messageId)),
    );

  return {
    faults,
    addMessage: (message) =>
      void messages.set(messageKey(message.accountId, message.messageId), message),
    async record(_ws, accountId, messageIds, added) {
      const failure = faults.take();
      if (failure) return err(failure);
      for (const record of added) {
        const at = recordKey(record.accountId, record.messageId, record.partId);
        const stored = records.get(at);
        records.set(at, {
          ...record,
          sha256: stored?.sha256 ?? null,
          hiddenAt: stored?.hiddenAt ?? null,
        });
      }
      for (const id of messageIds) read.add(messageKey(accountId, id));
      return ok(undefined);
    },
    async unread(_ws, accountId, limit) {
      return ok(
        unread([accountId])
          .slice(0, limit)
          .map((m) => m.messageId as never),
      );
    },
    async unreadCount(_ws, accountIds) {
      return ok(unread(accountIds).length);
    },
    async setHash(_ws, accountId, messageId, partId, sha256) {
      const failure = faults.take();
      if (failure) return err(failure);
      const found = records.get(recordKey(accountId, messageId, partId));
      if (found !== undefined) found.sha256 = sha256;
      return ok(undefined);
    },
    async files(ws, filter, { offset, limit, after }) {
      const rows = newestFirst(await match(ws, filter)).filter(
        (row) => after === undefined || byCatalogOrder(cursorOf(row), after) > 0,
      );
      const found = rows.map(({ record, message }) => ({
        ...record,
        receivedAt: message.receivedAt,
        domain: message.domain,
        copies:
          record.sha256 === null
            ? 1
            : [...records.values()].filter((o) => o.sha256 === record.sha256).length,
      }));
      return ok(found.slice(offset, offset + limit));
    },
    async kinds(ws, accountIds) {
      const counts = new Map<DocumentKind, { count: number; saved: number }>();
      for (const { record, saved: isSaved } of await match(ws, { accountIds })) {
        const entry = counts.get(record.documentKind) ?? { count: 0, saved: 0 };
        counts.set(record.documentKind, {
          count: entry.count + 1,
          saved: entry.saved + (isSaved ? 1 : 0),
        });
      }
      return ok([...counts].map(([kind, entry]) => ({ kind, ...entry })));
    },
    async years(ws, accountIds, kind) {
      const counts = new Map<string, number>();
      for (const { message } of await match(ws, { accountIds, documentKinds: [kind] })) {
        const year = message.receivedAt.slice(0, 4);
        counts.set(year, (counts.get(year) ?? 0) + 1);
      }
      return ok(
        [...counts]
          .map(([year, count]) => ({ year, count }))
          .sort((a, b) => b.year.localeCompare(a.year)),
      );
    },
    async issuers(ws, query, { offset, limit }) {
      const byDomain = new Map<string, [Row, ...Row[]]>();
      const rows = await match(ws, {
        accountIds: query.accountIds,
        documentKinds: [query.kind],
        datePrefix: query.year,
      });
      for (const row of newestFirst(rows)) {
        const domain = row.message.domain ?? "";
        const same = byDomain.get(domain);
        if (same === undefined) byDomain.set(domain, [row]);
        else same.push(row);
      }
      const issuers = [...byDomain].map(([domain, same]) => issuerOf(domain, same));
      return ok(issuers.slice(offset, offset + limit));
    },
    async otherTypes(ws, accountIds, smallBelow) {
      const counts = Object.fromEntries(OTHER_TYPES.map((type) => [type, 0])) as Record<
        OtherType,
        number
      >;
      for (const { record } of await match(ws, { accountIds, documentKinds: ["other"] }))
        counts[isSmallPicture(record, smallBelow) ? "small-picture" : record.kind] += 1;
      const hidden = [...records.values()].filter(
        (r) => r.hiddenAt !== null && accountIds.includes(r.accountId),
      );
      const newest = hidden
        .map((r) => r.hiddenAt ?? "")
        .sort()
        .at(-1);
      return ok({
        counts,
        hidden: hidden.length,
        lastHide:
          newest === undefined
            ? null
            : { at: newest, count: hidden.filter((r) => r.hiddenAt === newest).length },
      });
    },
    async hideSmallPictures(ws, accountIds, smallBelow, at) {
      const failure = faults.take();
      if (failure) return err(failure);
      const shown = await match(ws, { accountIds, documentKinds: ["other"] });
      const small = shown.filter(({ record }) => isSmallPicture(record, smallBelow));
      for (const { record } of small) record.hiddenAt = at;
      return ok(small.length);
    },
    async showHidden(_ws, accountIds, at) {
      const failure = faults.take();
      if (failure) return err(failure);
      const hidden = [...records.values()].filter(
        (r) => r.hiddenAt === at && accountIds.includes(r.accountId),
      );
      for (const record of hidden) record.hiddenAt = null;
      return ok(hidden.length);
    },
    async duplicates() {
      return ok([]);
    },
    async factsOf(_ws, accountId, messageId, partId) {
      const message = messages.get(messageKey(accountId, messageId));
      const record = records.get(recordKey(accountId, messageId, partId));
      return ok(
        message === undefined
          ? null
          : {
              domain: message.domain,
              receivedAt: message.receivedAt,
              mimeType: record?.mimeType ?? null,
            },
      );
    },
  };
}
