// Guards: documents that are saved twice, saved into the wrong place, listed with logos, or lost on a failed write.

import { createCancelSource } from "@pochimail/kernel/common";
import { Offline, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { AttachmentInfo } from "./model/attachment-info.ts";
import { DEFAULT_DOCUMENT_LAYOUT } from "./model/layout.ts";
import { exporterContract } from "./testing/exporter-contract.ts";
import { createFakeAttachmentSource } from "./testing/fake-attachment-source.ts";
import { createFakeDocumentIndex } from "./testing/fake-document-index.ts";
import { createFakeExporter } from "./testing/fake-exporter.ts";
import { createFakeFolderWriter } from "./testing/fake-folder-writer.ts";
import { folderWriterContract } from "./testing/folder-writer-contract.ts";
import { createInMemoryAttachmentCatalog } from "./testing/in-memory-attachment-catalog.ts";
import { createInMemorySavedDocumentStore } from "./testing/in-memory-saved-document-store.ts";
import { savedDocumentStoreContract } from "./testing/saved-document-store-contract.ts";
import { FolderChoice } from "./use-cases/folder-choice.ts";
import { ListDocuments } from "./use-cases/list-documents.ts";
import { SaveDocuments } from "./use-cases/save-documents.ts";
import { SaveSenderDocuments } from "./use-cases/save-sender-documents.ts";

exporterContract(createFakeExporter);
savedDocumentStoreContract(createInMemorySavedDocumentStore);
folderWriterContract(() => {
  const writer = createFakeFolderWriter();
  return { writer, folder: "/f", contents: async () => [...writer.files().values()] };
});

const ws = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const a1 = "acc_00000000-0000-4000-8000-0000000000b1" as AccountId;
const a2 = "acc_00000000-0000-4000-8000-0000000000b2" as AccountId;
const live = () => new AbortController().signal;
const bytes = (...n: number[]) => new Uint8Array(n);
const file = (
  messageId: string,
  partId: string,
  over: Partial<AttachmentInfo> = {},
): AttachmentInfo => ({
  messageId,
  partId,
  name: "invoice.pdf",
  mimeType: "application/pdf",
  sizeBytes: 3,
  inline: false,
  ...over,
});

const sender = (n: number, account = a1, count = 1) => ({
  accountId: account,
  senderKey: `s${n}`,
  domain: null,
  latestMessageId: `m${n}` as MessageId,
  count,
  lastReceivedAt: "2026-01-01T00:00:00.000Z",
  saved: false,
  messageIds: Array.from(
    { length: count },
    (_, i) => `m${n}${i === 0 ? "" : `-${i}`}` as MessageId,
  ),
});

function setup() {
  const source = createFakeAttachmentSource();
  const store = createInMemorySavedDocumentStore();
  const writer = createFakeFolderWriter();
  const folder = new FolderChoice({ store });
  const clock = { now: () => new Date("2026-02-02T00:00:00.000Z") };
  const catalog = createInMemoryAttachmentCatalog(
    ["m0", "m1", "m2"].map((messageId) => ({
      accountId: a1,
      messageId,
      receivedAt: "2026-03-12T10:00:00.000Z",
      domain: "amazon.com",
    })),
  );
  const organization = {
    layout: async () => DEFAULT_DOCUMENT_LAYOUT,
    accountFolder: async () => "Account",
  };
  const save = new SaveDocuments({ source, store, catalog, organization, writer, folder, clock });
  return { source, store, writer, folder, catalog, save };
}

describe("ListDocuments", () => {
  it("pages the senders and says where the next page starts (guards a list that never ends or drops senders)", async () => {
    const index = createFakeDocumentIndex(Array.from({ length: 51 }, (_, i) => sender(i)));
    const list = new ListDocuments({ index });
    const first = unwrap(await list.execute(ws, { accountIds: [a1], offset: 0 }));
    expect(first.senders).toHaveLength(50);
    expect(first.nextOffset).toBe(50);
    const last = unwrap(await list.execute(ws, { accountIds: [a1], offset: 50 }));
    expect(last.senders.map((s) => s.senderKey)).toEqual(["s50"]);
    expect(last.nextOffset).toBeNull();
  });

  it("shows only the chosen accounts' senders and no message ids (guards a leak of another account)", async () => {
    const index = createFakeDocumentIndex([sender(1, a1), sender(2, a2)]);
    const page = unwrap(
      await new ListDocuments({ index }).execute(ws, { accountIds: [a2], offset: 0 }),
    );
    expect(page.senders.map((s) => s.senderKey)).toEqual(["s2"]);
    expect(page.senders[0]).not.toHaveProperty("messageIds");
  });
});

describe("SaveSenderDocuments", () => {
  it("saves every real document of the sender, and drops logos and inline images (guards a sender save that stores signature images)", async () => {
    const { source, writer, folder, save } = setup();
    source.attach(file("m1", "1"), bytes(1));
    source.attach(file("m1-1", "1", { name: "scan.pdf" }), bytes(2));
    source.attach(
      file("m1-1", "2", {
        name: "sig.png",
        mimeType: "image/png",
        sizeBytes: 90_000,
        inline: true,
      }),
      bytes(3),
    );
    folder.choose(ws, "/docs");
    const index = createFakeDocumentIndex([sender(1, a1, 2)]);
    const outcome = unwrap(
      await new SaveSenderDocuments({ index, source, save }).execute(
        ws,
        [{ accountId: a1, senderKey: "s1" }],
        live(),
      ),
    );
    expect(outcome).toEqual({ saved: 2, alreadySaved: 0, failed: 0 });
    expect(writer.files().size).toBe(2);
  });

  it("counts a sender whose mail cannot be read as failed and keeps going (guards one bad sender stopping the rest)", async () => {
    const { source, folder, save } = setup();
    source.attach(file("m2", "1"), bytes(5));
    folder.choose(ws, "/docs");
    source.faults.failWith(new Offline(), { times: 1 });
    const index = createFakeDocumentIndex([sender(1), sender(2)]);
    const outcome = unwrap(
      await new SaveSenderDocuments({ index, source, save }).execute(
        ws,
        [
          { accountId: a1, senderKey: "s1" },
          { accountId: a1, senderKey: "s2" },
        ],
        live(),
      ),
    );
    expect(outcome).toEqual({ saved: 1, alreadySaved: 0, failed: 1 });
  });
});

describe("SaveDocuments", () => {
  it("writes the file into its Kind/Sender/Year folder with a generated name and never the attachment name (guards a save that goes elsewhere)", async () => {
    const { source, writer, store, folder, save } = setup();
    source.attach(file("m0", "1", { name: "../etc/invoice.pdf" }), bytes(7, 7));
    folder.choose(ws, "/docs");
    const outcome = unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live()));
    expect(outcome).toEqual({ saved: 1, alreadySaved: 0, failed: 0 });
    expect([...writer.files().keys()]).toEqual([
      "/docs/Invoices/amazon.com/2026/2026-03-12 Amazon invoice.pdf",
    ]);
    expect(unwrap(await store.atRoot(ws, "/docs"))).toEqual([]);
    expect(unwrap(await store.lastDestination(ws))).toBe("/docs");
  });

  it("writes the same content once, even from two messages or two accounts (guards duplicates)", async () => {
    const { source, writer, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(9));
    source.attach(file("m1", "1", { name: "copy.pdf" }), bytes(9));
    folder.choose(ws, "/docs");
    const outcome = unwrap(
      await save.execute(
        ws,
        [
          { accountId: a1, id: "m0/1" },
          { accountId: a2, id: "m1/1" },
        ],
        live(),
      ),
    );
    expect(outcome).toEqual({ saved: 1, alreadySaved: 1, failed: 0 });
    expect(writer.files().size).toBe(1);
    const again = unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live()));
    expect(again.alreadySaved).toBe(1);
  });

  it("counts a failed write and records nothing (guards a document marked saved that is not on disk)", async () => {
    const { source, writer, store, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    folder.choose(ws, "/docs");
    writer.faults.failWith(new StorageError(), { times: 1 });
    expect(unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live())).failed).toBe(1);
    expect(unwrap(await store.savedFrom(ws, a1, ["m0" as MessageId])).size).toBe(0);
    expect(unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live())).saved).toBe(1);
  });

  it("counts an unknown part, an unreadable id and a failed download as failed (guards a crash on stale ids)", async () => {
    const { source, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    folder.choose(ws, "/docs");
    const items = [
      { accountId: a1, id: "m0/9" },
      { accountId: a1, id: "nonsense" },
    ];
    expect(unwrap(await save.execute(ws, items, live())).failed).toBe(2);
    source.faults.failWith(new Offline());
    expect(unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live())).failed).toBe(1);
  });

  // Guards: a file written while its hash was never recorded, so Tidy cannot tell it apart.
  it("counts a failed hash record as failed and writes nothing", async () => {
    const { source, writer, store, folder, catalog, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    folder.choose(ws, "/docs");
    catalog.faults.failWith(new StorageError(), { times: 1 });
    const outcome = unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live()));
    expect(outcome.failed).toBe(1);
    expect(writer.files().size).toBe(0);
    expect(unwrap(await store.savedFrom(ws, a1, ["m0" as MessageId])).size).toBe(0);
  });

  it("refuses without a chosen folder, and stops when cancelled (guards writing nowhere or after cancel)", async () => {
    const { source, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    const none = await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live());
    expect(!none.ok && none.error.code).toBe("domain.invalid_state");
    folder.choose(ws, "/docs");
    const cancel = createCancelSource();
    cancel.abort();
    const stopped = await save.execute(ws, [{ accountId: a1, id: "m0/1" }], cancel.signal);
    expect(!stopped.ok && stopped.error.code).toBe("operation.cancelled");
  });

  it("falls back to the last destination after a restart (guards asking for the folder every launch)", async () => {
    const { source, store, writer, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    folder.choose(ws, "/docs");
    unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live()));
    const restarted = new FolderChoice({ store });
    expect(unwrap(await restarted.current(ws))).toBe("/docs");
    expect(writer.files().size).toBe(1);
  });
});
