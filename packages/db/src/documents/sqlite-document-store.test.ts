import {
  savedDocument,
  savedDocumentStoreContract,
} from "@pochimail/documents/testing/saved-document-store-contract";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { guardSchema } from "../schema-guard.ts";
import { harness } from "../test-support/harness.ts";
import { open } from "../test-support/storage.ts";
import { createSqliteDocumentStore } from "./sqlite-document-store.ts";

savedDocumentStoreContract(() => createSqliteDocumentStore(open()));

describe("sqlite document store", () => {
  // Guards: a saved row keeping a name or bytes, a column outside ADR 0014, or a record left behind by a removed account.
  it("stores ids, hash and folder only, passes the schema guard, and goes with the account but never touches a file", async () => {
    const h = harness();
    await h.uow.run(async (tx) => {
      await tx.repositories.accounts.save(makeAccount());
      return ok(undefined);
    });
    const store = createSqliteDocumentStore(h.storage);
    const doc = savedDocument({ workspaceId: WS_A, accountId: ACCOUNT_1, destination: "/docs" });
    unwrap(await store.add(doc));
    expect(guardSchema(h.storage.writer).ok).toBe(true);
    expect(h.storage.writer.prepare("SELECT * FROM saved_document").all()).toEqual([
      {
        workspace_id: WS_A,
        account_id: ACCOUNT_1,
        message_id: "msg-1",
        part_id: "1",
        sha256: "a".repeat(64),
        destination: "/docs",
        path: null,
        tidy_run: null,
        saved_at: "2026-01-01T00:00:00.000Z",
      },
    ]);
    unwrap(await h.uow.run((tx) => tx.repositories.accounts.remove(WS_A, ACCOUNT_1)));
    expect(unwrap(await store.findByHash(WS_A, "a".repeat(64)))).toBeNull();
  });
});
