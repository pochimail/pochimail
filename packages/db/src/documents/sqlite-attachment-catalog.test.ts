import { makeSignal } from "@pochimail/classification/testing/signal-repository-contract";
import type { AttachmentRecord } from "@pochimail/documents/model/attachment-record";
import type { MessageId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeAccount, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { guardSchema } from "../schema-guard.ts";
import { harness, mail, put } from "../test-support/harness.ts";
import { createSqliteAttachmentCatalog } from "./sqlite-attachment-catalog.ts";

const record = (
  messageId: string,
  partId: string,
  over: Partial<AttachmentRecord> = {},
): AttachmentRecord => ({
  accountId: ACCOUNT_1,
  messageId: messageId as MessageId,
  partId,
  kind: "pdf",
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
      "extension",
      "kind",
      "message_id",
      "mime_type",
      "part_id",
      "sha256",
      "size",
      "workspace_id",
    ]);
  });

  // Guards: grouping or filtering that mixes kinds, senders or dates, a lost hash on re-record, and missed duplicates.
  it("groups by kind, sender and date, filters, pages, and finds duplicates by hash", async () => {
    const { catalog } = await seeded();
    unwrap(
      await catalog.record(WS_A, ACCOUNT_1, ["msg-1", "msg-2", "msg-3"] as MessageId[], [
        record("msg-1", "1"),
        record("msg-2", "1"),
        record("msg-3", "1", {
          kind: "image",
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
      unwrap(await catalog.groups(WS_A, "kind", filter, page))
        .map((g) => [g.key, g.count])
        .sort(),
    ).toEqual([
      ["image", 1],
      ["pdf", 2],
    ]);
    expect(
      unwrap(await catalog.groups(WS_A, "date-year", filter, page)).map((g) => g.count),
    ).toEqual([3]);
    expect(unwrap(await catalog.groups(WS_A, "sender", filter, page)).map((g) => g.key)).toEqual([
      "",
    ]);
    expect(
      unwrap(await catalog.groups(WS_A, "kind", filter, { offset: 1, limit: 1 })),
    ).toHaveLength(1);
    expect(unwrap(await catalog.groups(WS_A, "kind", filter, { offset: 2, limit: 1 }))).toEqual([]);
    expect(unwrap(await catalog.files(WS_A, { ...filter, kinds: ["image"] }, page))).toHaveLength(
      1,
    );
    expect(unwrap(await catalog.files(WS_A, { ...filter, datePrefix: "1999" }, page))).toEqual([]);
    expect(unwrap(await catalog.files(WS_A, { accountIds: [] }, page))).toEqual([]);
    expect(unwrap(await catalog.files(WS_A, filter, { offset: 2, limit: 5 }))).toHaveLength(1);
    const files = unwrap(await catalog.files(WS_A, { ...filter, kinds: ["pdf"] }, page));
    expect(files.map((f) => f.copies)).toEqual([2, 2]);
    expect(unwrap(await catalog.duplicates(WS_A, [ACCOUNT_1], page))).toEqual([
      { sha256: "a".repeat(64), count: 2, sizeBytes: 200 },
    ]);
    const facts = unwrap(await catalog.factsOf(WS_A, ACCOUNT_1, "msg-3", "1"));
    expect(facts?.mimeType).toBe("image/png");
    expect(unwrap(await catalog.factsOf(WS_A, ACCOUNT_1, "nope", "1"))).toBeNull();
  });
});
