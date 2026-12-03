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
  // Guards: senders that are not has-document, not of the chosen accounts, double counted, or not newest first.
  it("lists the senders of has-document messages of the chosen accounts, newest first, in pages", async () => {
    const h = harness();
    const other = "acc-2" as AccountId;
    await h.uow.run(async (tx) => {
      await tx.repositories.accounts.save(makeAccount());
      await tx.repositories.accounts.save(makeAccount({ id: other, address: "two@example.com" }));
      return ok(undefined);
    });
    await put(h, [
      mail(1, { from: "a@example.com" }),
      mail(2, { from: "a@example.com" }),
      mail(3, { from: "b@example.com" }),
      mail(4, { accountId: other }),
      mail(5, { from: "a@example.com" }),
    ]);
    await h.uow.run(async (tx) => {
      unwrap(
        await tx.repositories.signals.replaceForMessages(
          WS_A,
          ["msg-1", "msg-3", "msg-4", "msg-5"] as MessageId[],
          [1, 3, 4, 5].map((n) => makeSignal(n, { kind: "has-document" })),
        ),
      );
      return ok(undefined);
    });
    const store = createSqliteDocumentStore(h.storage);
    const senders = async (accounts: AccountId[], offset: number, limit: number) =>
      unwrap(await store.senders(WS_A, accounts, { offset, limit }));
    const all = await senders([ACCOUNT_1], 0, 10);
    expect(all.map((s) => [s.count, s.latestMessageId, s.saved])).toEqual([
      [2, "msg-5", false],
      [1, "msg-3", false],
    ]);
    expect((await senders([ACCOUNT_1], 1, 10)).map((s) => s.count)).toEqual([1]);
    expect((await senders([other], 0, 10)).map((s) => s.latestMessageId)).toEqual(["msg-4"]);
    expect(await senders([], 0, 10)).toEqual([]);
    const first = all[0];
    const ids = unwrap(await store.messageIdsOfSender(WS_A, ACCOUNT_1, first?.senderKey ?? "", 10));
    expect(ids).toEqual(["msg-5", "msg-1"]);
    unwrap(
      await store.add(
        savedDocument({ workspaceId: WS_A, accountId: ACCOUNT_1, messageId: "msg-3" as MessageId }),
      ),
    );
    expect((await senders([ACCOUNT_1], 0, 10)).map((s) => s.saved)).toEqual([false, true]);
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
        path: null,
        tidy_run: null,
        saved_at: "2026-01-01T00:00:00.000Z",
      },
    ]);
    unwrap(await h.uow.run((tx) => tx.repositories.accounts.remove(WS_A, ACCOUNT_1)));
    expect(unwrap(await store.findByHash(WS_A, "a".repeat(64)))).toBeNull();
  });
});
