import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import { documentId, type SavedDocument } from "../model/saved-document.ts";
import type { SavedDocumentStore } from "../ports/saved-document-store.ts";

const ws = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const other = "wsp_00000000-0000-4000-8000-0000000000a2" as WorkspaceId;
const account = "acc_00000000-0000-4000-8000-0000000000b1" as AccountId;

export const savedDocument = (over: Partial<SavedDocument> = {}): SavedDocument => ({
  schemaVersion: 1,
  workspaceId: ws,
  accountId: account,
  messageId: "msg-1" as MessageId,
  partId: "1",
  sha256: "a".repeat(64),
  destination: "/folder",
  path: null,
  tidyRun: null,
  savedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

export const savedDocumentStoreChecks: readonly Check<SavedDocumentStore>[] = [
  check(
    "a saved document is found by its hash and listed as saved (guards a lost save)",
    async (store) => {
      unwrap(await store.add(savedDocument()));
      expect(unwrap(await store.findByHash(ws, "a".repeat(64)))?.destination).toBe("/folder");
      const saved = unwrap(
        await store.savedFrom(ws, account, ["msg-1" as MessageId, "msg-2" as MessageId]),
      );
      expect([...saved]).toEqual([documentId("msg-1", "1")]);
    },
  ),
  check(
    "one saved attachment is read by its key (guards a preview of the wrong file)",
    async (store) => {
      unwrap(await store.add(savedDocument({ path: "Invoices/a.pdf" })));
      const key = { accountId: account, messageId: "msg-1", partId: "1" };
      expect(unwrap(await store.get(ws, key))?.path).toBe("Invoices/a.pdf");
      expect(unwrap(await store.get(ws, { ...key, partId: "2" }))).toBeNull();
      expect(unwrap(await store.get(other, key))).toBeNull();
    },
  ),
  check("another workspace sees nothing (guards a leak across workspaces)", async (store) => {
    unwrap(await store.add(savedDocument()));
    expect(unwrap(await store.findByHash(other, "a".repeat(64)))).toBeNull();
    expect(unwrap(await store.savedFrom(other, account, ["msg-1" as MessageId])).size).toBe(0);
    expect(unwrap(await store.lastDestination(other))).toBeNull();
  }),
  check(
    "adding the same attachment twice keeps one record (guards a double save)",
    async (store) => {
      unwrap(await store.add(savedDocument()));
      unwrap(await store.add(savedDocument({ destination: "/second" })));
      expect(unwrap(await store.savedFrom(ws, account, ["msg-1" as MessageId])).size).toBe(1);
    },
  ),
  check(
    "the last destination is the folder of the latest save (guards a forgotten folder)",
    async (store) => {
      expect(unwrap(await store.lastDestination(ws))).toBeNull();
      unwrap(await store.add(savedDocument({ destination: "/one" })));
      unwrap(
        await store.add(
          savedDocument({ partId: "2", sha256: "b".repeat(64), destination: "/two" }),
        ),
      );
      expect(unwrap(await store.lastDestination(ws))).toBe("/two");
    },
  ),
  check(
    "a move is recorded and found by its Tidy run; only a never-moved file can be tidied (guards a lost undo or a rename every run)",
    async (store) => {
      unwrap(await store.add(savedDocument()));
      unwrap(
        await store.add(
          savedDocument({ partId: "2", sha256: "b".repeat(64), path: "2026-01-01 document.pdf" }),
        ),
      );
      expect(unwrap(await store.atRoot(ws, "/folder")).map((d) => d.partId)).toEqual(["1"]);
      unwrap(
        await store.relocate(ws, savedDocument(), { path: "Invoices/a.pdf", tidyRun: "run-1" }),
      );
      expect(unwrap(await store.atRoot(ws, "/folder"))).toHaveLength(0);
      expect(unwrap(await store.ofTidyRun(ws, "run-1")).map((d) => d.path)).toEqual([
        "Invoices/a.pdf",
      ]);
      expect(unwrap(await store.ofTidyRun(ws, "run-2"))).toEqual([]);
    },
  ),
];

/** Contract for any `SavedDocumentStore`. `make` returns a fresh, empty store. */
export function savedDocumentStoreContract(
  make: () => SavedDocumentStore | Promise<SavedDocumentStore>,
): void {
  registerContract("SavedDocumentStore contract", savedDocumentStoreChecks, make);
}
