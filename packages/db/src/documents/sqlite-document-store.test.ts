import { makeSignal } from "@pochimail/classification/testing/signal-repository-contract";
import {
  savedDocument,
  savedDocumentStoreContract,
} from "@pochimail/documents/testing/saved-document-store-contract";
import type { AccountId, MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { guardSchema } from "../schema-guard.ts";
import { harness, mail, put } from "../test-support/harness.ts";
import { open } from "../test-support/storage.ts";
import { createSqliteDocumentStore } from "./sqlite-document-store.ts";

savedDocumentStoreContract(() => createSqliteDocumentStore(open()));

describe("sqlite document store", () => {
  // Guards: candidates that are not has-document messages, not of the chosen accounts, or not newest first.
  it("lists has-document messages of the chosen accounts, newest first, in pages", async () => {
    const h = harness();
    const other = "acc-2" as AccountId;
    await h.uow.run(async (tx) => {
      await tx.repositories.accounts.save(makeAccount());
      await tx.repositories.accounts.save(makeAccount({ id: other, address: "two@example.com" }));
      return ok(undefined);
    });
    await put(h, [mail(1), mail(2), mail(3), mail(4, { accountId: other })]);
    const withDocument = ["msg-1", "msg-3", "msg-4"] as MessageId[];
    await h.uow.run(async (tx) => {
      unwrap(
        await tx.repositories.signals.replaceForMessages(
          WS_A,
          withDocument,
          [1, 3, 4].map((n) => makeSignal(n, { kind: "has-document" })),
        ),
      );
      return ok(undefined);
    });
    const store = createSqliteDocumentStore(h.storage);
    const ids = async (accounts: AccountId[], offset: number, limit: number) =>
      unwrap(await store.candidates(WS_A, accounts, { offset, limit })).map((c) => c.messageId);
    expect(await ids([ACCOUNT_1], 0, 10)).toEqual(["msg-3", "msg-1"]);
    expect(await ids([ACCOUNT_1], 1, 10)).toEqual(["msg-1"]);
    expect(await ids([other], 0, 10)).toEqual(["msg-4"]);
    expect(await ids([], 0, 10)).toEqual([]);
  });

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
        saved_at: "2026-01-01T00:00:00.000Z",
      },
    ]);
    unwrap(await h.uow.run((tx) => tx.repositories.accounts.remove(WS_A, ACCOUNT_1)));
    expect(unwrap(await store.findByHash(WS_A, "a".repeat(64)))).toBeNull();
  });
});
