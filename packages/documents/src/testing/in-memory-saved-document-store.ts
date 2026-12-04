import type { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { createFaults, type Faults } from "@pochimail/kernel/testing/faults";
import { documentId, type SavedDocument } from "../model/saved-document.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

export interface InMemorySavedDocumentStore extends SavedDocumentStore {
  readonly faults: Faults<StorageError>;
}

export function createInMemorySavedDocumentStore(): InMemorySavedDocumentStore {
  const rows: SavedDocument[] = [];
  const faults = createFaults<StorageError>();
  return {
    faults,
    async savedFrom(ws, accountId, messageIds) {
      const failure = faults.take();
      if (failure) return err(failure);
      return ok(
        new Set(
          rows
            .filter(
              (r) =>
                r.workspaceId === ws &&
                r.accountId === accountId &&
                messageIds.includes(r.messageId),
            )
            .map((r) => documentId(r.messageId, r.partId)),
        ),
      );
    },
    async get(ws, key) {
      const failure = faults.take();
      if (failure) return err(failure);
      return ok(
        rows.find(
          (r) =>
            r.workspaceId === ws &&
            r.accountId === key.accountId &&
            r.messageId === key.messageId &&
            r.partId === key.partId,
        ) ?? null,
      );
    },
    async findByHash(ws, sha256) {
      const failure = faults.take();
      if (failure) return err(failure);
      return ok(rows.find((r) => r.workspaceId === ws && r.sha256 === sha256) ?? null);
    },
    async add(document) {
      const failure = faults.take();
      if (failure) return err(failure);
      const same = (r: SavedDocument) =>
        r.workspaceId === document.workspaceId &&
        r.accountId === document.accountId &&
        r.messageId === document.messageId &&
        r.partId === document.partId;
      const at = rows.findIndex(same);
      if (at >= 0) rows[at] = { ...document };
      else rows.push({ ...document });
      return ok(undefined);
    },
    async atRoot(ws, destination) {
      const failure = faults.take();
      if (failure) return err(failure);
      return ok(
        rows.filter(
          (r) => r.workspaceId === ws && r.destination === destination && r.path === null,
        ),
      );
    },
    async ofTidyRun(ws, run) {
      const failure = faults.take();
      if (failure) return err(failure);
      return ok(rows.filter((r) => r.workspaceId === ws && r.tidyRun === run));
    },
    async relocate(ws, key, move) {
      const failure = faults.take();
      if (failure) return err(failure);
      rows.forEach((r, at) => {
        if (
          r.workspaceId === ws &&
          r.accountId === key.accountId &&
          r.messageId === key.messageId &&
          r.partId === key.partId
        )
          rows[at] = { ...r, path: move.path, tidyRun: move.tidyRun };
      });
      return ok(undefined);
    },
    async lastDestination(ws) {
      const failure = faults.take();
      if (failure) return err(failure);
      return ok(rows.findLast((r) => r.workspaceId === ws)?.destination ?? null);
    },
  };
}
