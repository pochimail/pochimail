import { makeSignal } from "@pochimail/classification/testing/signal-repository-contract";
import type { AttachmentRecord } from "@pochimail/documents/model/attachment-record";
import { attachmentCatalogContract } from "@pochimail/documents/testing/attachment-catalog-contract";
import { savedDocument } from "@pochimail/documents/testing/saved-document-store-contract";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { guardSchema } from "../schema-guard.ts";
import { harness, mail, put } from "../test-support/harness.ts";
import { createSqliteAttachmentCatalog } from "./sqlite-attachment-catalog.ts";
import { createSqliteDocumentStore } from "./sqlite-document-store.ts";

const record = (
  messageId: string,
  partId: string,
  over: Partial<AttachmentRecord> = {},
): AttachmentRecord => ({
  accountId: ACCOUNT_1,
  messageId: messageId as MessageId,
  partId,
  kind: "pdf",
  documentKind: "invoice",
  mimeType: "application/pdf",
  sizeBytes: 100,
  extension: "pdf",
  ...over,
});
const page = { offset: 0, limit: 50 };

async function seeded() {
  const h = harness();
  await h.uow.run(async (tx) => {
    await tx.repositories.accounts.save(makeAccount());
    return ok(undefined);
  });
  await put(h, [
    mail(1, { from: "a@example.com" }),
    mail(2, { from: "a@example.com" }),
    mail(3, { from: "b@example.com" }),
  ]);
  await h.uow.run(async (tx) => {
    unwrap(
      await tx.repositories.signals.replaceForMessages(
        WS_A,
        ["msg-1", "msg-2", "msg-3"] as MessageId[],
        [1, 2, 3].map((n) => makeSignal(n, { kind: "has-document" })),
      ),
    );
    return ok(undefined);
  });
  return { h, catalog: createSqliteAttachmentCatalog(h.storage) };
}

describe("sqlite attachment catalog", () => {
  // Guards: a backfill that never ends (messages without attachments re-read forever), or one that keeps a name.
  it("stores metadata only, marks read messages even with no attachment, and the schema guard passes", async () => {
    const { h, catalog } = await seeded();
    expect(unwrap(await catalog.unread(WS_A, ACCOUNT_1, 10))).toHaveLength(3);
    unwrap(
      await catalog.record(WS_A, ACCOUNT_1, ["msg-1", "msg-2"] as MessageId[], [
        record("msg-1", "1"),
      ]),
    );
    expect(unwrap(await catalog.unread(WS_A, ACCOUNT_1, 10))).toEqual(["msg-3"]);
    expect(guardSchema(h.storage.writer).ok).toBe(true);
    expect(
      Object.keys(h.storage.writer.prepare("SELECT * FROM attachment").get() as object).sort(),
    ).toEqual([
      "account_id",
      "document_kind",
      "extension",
      "hidden_at",
      "kind",
      "message_id",
      "mime_type",
      "part_id",
      "sha256",
      "size",
      "workspace_id",
    ]);
  });

  // Guards: filtering or paging that mixes dates or accounts, a lost hash on re-record, and missed duplicates.
  it("filters, pages, and finds duplicates by hash", async () => {
    const { catalog } = await seeded();
    unwrap(
      await catalog.record(WS_A, ACCOUNT_1, ["msg-1", "msg-2", "msg-3"] as MessageId[], [
        record("msg-1", "1"),
        record("msg-2", "1"),
        record("msg-3", "1", {
          kind: "image",
          documentKind: "id",
          mimeType: "image/png",
          extension: "png",
          sizeBytes: 50,
        }),
      ]),
    );
    unwrap(await catalog.setHash(WS_A, ACCOUNT_1, "msg-1", "1", "a".repeat(64)));
    unwrap(await catalog.setHash(WS_A, ACCOUNT_1, "msg-2", "1", "a".repeat(64)));
    unwrap(await catalog.record(WS_A, ACCOUNT_1, [], [record("msg-1", "1", { sizeBytes: 100 })]));
    const filter = { accountIds: [ACCOUNT_1] };
    expect(
      unwrap(await catalog.files(WS_A, { ...filter, documentKinds: ["id"] }, page)),
    ).toHaveLength(1);
    expect(unwrap(await catalog.files(WS_A, { ...filter, datePrefix: "1999" }, page))).toEqual([]);
    expect(unwrap(await catalog.files(WS_A, { accountIds: [] }, page))).toEqual([]);
    expect(unwrap(await catalog.files(WS_A, filter, { offset: 2, limit: 5 }))).toHaveLength(1);
    const files = unwrap(
      await catalog.files(WS_A, { ...filter, documentKinds: ["invoice"] }, page),
    );
    expect(files.map((f) => f.copies)).toEqual([2, 2]);
    expect(unwrap(await catalog.duplicates(WS_A, [ACCOUNT_1], page))).toEqual([
      { sha256: "a".repeat(64), count: 2, sizeBytes: 200 },
    ]);
    const facts = unwrap(await catalog.factsOf(WS_A, ACCOUNT_1, "msg-3", "1"));
    expect(facts?.mimeType).toBe("image/png");
    expect(unwrap(await catalog.factsOf(WS_A, ACCOUNT_1, "nope", "1"))).toBeNull();
  });

  // Guards: documents read before kinds existed shown under a wrong kind instead of waiting to be read again.
  it("leaves out documents whose kind is not told yet", async () => {
    const { h, catalog } = await seeded();
    unwrap(await catalog.record(WS_A, ACCOUNT_1, ["msg-1"] as MessageId[], [record("msg-1", "1")]));
    expect(unwrap(await catalog.kinds(WS_A, [ACCOUNT_1]))).toHaveLength(1);
    h.storage.writer.prepare("UPDATE attachment SET document_kind = NULL").run();
    expect(unwrap(await catalog.kinds(WS_A, [ACCOUNT_1]))).toEqual([]);
    expect(unwrap(await catalog.files(WS_A, { accountIds: [ACCOUNT_1] }, page))).toEqual([]);
  });
});

attachmentCatalogContract(async () => {
  const h = harness();
  await h.uow.run(async (tx) => {
    await tx.repositories.accounts.save(makeAccount());
    return ok(undefined);
  });
  const store = createSqliteDocumentStore(h.storage);
  const { writer } = h.storage;
  let n = 0;
  return {
    catalog: createSqliteAttachmentCatalog(h.storage),
    ws: WS_A,
    account: ACCOUNT_1,
    async addMessage({ messageId, receivedAt, domain }) {
      n += 1;
      const from = `${domain ?? "nobody.example"}-${domain === null ? "unknown" : "known"}@example.com`;
      await put(h, [mail(n, { id: messageId as MessageId, from, receivedAt })]);
      await h.uow.run(async (tx) => {
        unwrap(
          await tx.repositories.signals.replaceForMessages(
            WS_A,
            [messageId as MessageId],
            [makeSignal(n, { messageId: messageId as MessageId, kind: "has-document" })],
          ),
        );
        return ok(undefined);
      });
      // No domain: a sender scanned before sync kept one.
      if (domain === null)
        writer
          .prepare(
            `DELETE FROM sender_domain WHERE (workspace_id, account_id, sender_hash) IN
               (SELECT workspace_id, account_id, sender_hash FROM message WHERE workspace_id = ? AND id = ?)`,
          )
          .run(WS_A, messageId);
      else
        writer
          .prepare(
            `INSERT OR REPLACE INTO sender_domain (workspace_id, account_id, sender_hash, domain)
             SELECT workspace_id, account_id, sender_hash, ? FROM message WHERE workspace_id = ? AND id = ?`,
          )
          .run(domain, WS_A, messageId);
    },
    async markSaved(messageId, partId) {
      unwrap(
        await store.add(
          savedDocument({
            workspaceId: WS_A,
            accountId: ACCOUNT_1,
            messageId: messageId as MessageId,
            partId,
            sha256: `${messageId}-${partId}`.padEnd(64, "0"),
            path: `Invoices/${messageId}.pdf`,
          }),
        ),
      );
    },
  };
});
