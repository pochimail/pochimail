// Guards: documents that are saved twice, saved into the wrong place, listed with logos, or lost on a failed write.

import { createCancelSource } from "@pochimail/kernel/common";
import { Offline, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { AttachmentInfo } from "./model/attachment-info.ts";
import { safeFileName } from "./policies/file-name.ts";
import { exporterContract } from "./testing/exporter-contract.ts";
import { createFakeAttachmentSource } from "./testing/fake-attachment-source.ts";
import { createFakeDocumentIndex } from "./testing/fake-document-index.ts";
import { createFakeExporter } from "./testing/fake-exporter.ts";
import { createFakeFolderWriter } from "./testing/fake-folder-writer.ts";
import { folderWriterContract } from "./testing/folder-writer-contract.ts";
import { createInMemorySavedDocumentStore } from "./testing/in-memory-saved-document-store.ts";
import { savedDocumentStoreContract } from "./testing/saved-document-store-contract.ts";
import { FolderChoice } from "./use-cases/folder-choice.ts";
import { ListDocuments } from "./use-cases/list-documents.ts";
import { SaveDocuments } from "./use-cases/save-documents.ts";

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

function setup() {
  const source = createFakeAttachmentSource();
  const store = createInMemorySavedDocumentStore();
  const writer = createFakeFolderWriter();
  const folder = new FolderChoice({ store });
  const clock = { now: () => new Date("2026-02-02T00:00:00.000Z") };
  const save = new SaveDocuments({ source, store, writer, folder, clock });
  const index = (n: number, account = a1) =>
    createFakeDocumentIndex(
      Array.from({ length: n }, (_, i) => ({
        accountId: account,
        messageId: `m${i}` as MessageId,
      })),
    );
  const list = (n: number) => new ListDocuments({ index: index(n), source, store });
  return { source, store, writer, folder, save, list };
}

describe("ListDocuments", () => {
  it("keeps real documents and drops logos, inline images and pixels (guards a list full of signature images)", async () => {
    const { source, list } = setup();
    source.attach(file("m0", "1"), bytes(1));
    source.attach(
      file("m0", "2", { name: "logo.png", mimeType: "image/png", sizeBytes: 4_000 }),
      bytes(2),
    );
    source.attach(
      file("m0", "3", { name: "sig.png", mimeType: "image/png", sizeBytes: 90_000, inline: true }),
      bytes(3),
    );
    source.attach(
      file("m0", "4", { name: "pixel.gif", mimeType: "image/gif", sizeBytes: 43 }),
      bytes(4),
    );
    source.attach(
      file("m0", "5", { name: "scan.jpg", mimeType: "image/jpeg", sizeBytes: 300_000 }),
      bytes(5),
    );
    source.attach(file("m0", "6", { sizeBytes: 0 }), bytes());
    const page = unwrap(await list(1).execute(ws, { accountIds: [a1], offset: 0 }, live()));
    expect(page.items.map((i) => i.id)).toEqual(["m0/1", "m0/5"]);
    expect(page.nextOffset).toBeNull();
  });

  it("marks a saved document and pages by candidate message (guards a saved row shown as new)", async () => {
    const { source, list, folder, save } = setup();
    for (let i = 0; i < 26; i += 1) source.attach(file(`m${i}`, "1"), bytes(i));
    folder.choose(ws, "/docs");
    unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live()));
    const first = unwrap(await list(26).execute(ws, { accountIds: [a1], offset: 0 }, live()));
    expect(first.items).toHaveLength(25);
    expect(first.items[0]?.saved).toBe(true);
    expect(first.items[1]?.saved).toBe(false);
    expect(first.nextOffset).toBe(25);
    const last = unwrap(await list(26).execute(ws, { accountIds: [a1], offset: 25 }, live()));
    expect(last.items.map((i) => i.id)).toEqual(["m25/1"]);
  });

  it("answers the provider's error, not an empty list, when it cannot be reached (guards a silent offline)", async () => {
    const { source, list } = setup();
    source.faults.failWith(new Offline());
    const result = await list(1).execute(ws, { accountIds: [a1], offset: 0 }, live());
    expect(!result.ok && result.error.code).toBe("provider.offline");
  });

  it("skips accounts without candidates and fails on a storage error (guards swallowed failures)", async () => {
    const { source, store } = setup();
    source.attach(file("m0", "1"), bytes(1));
    const list = new ListDocuments({
      index: createFakeDocumentIndex([{ accountId: a1, messageId: "m0" as MessageId }]),
      source,
      store,
    });
    expect(
      unwrap(await list.execute(ws, { accountIds: [a2, a1], offset: 0 }, live())).items,
    ).toHaveLength(1);
    store.faults.failWith(new StorageError());
    expect((await list.execute(ws, { accountIds: [a1], offset: 0 }, live())).ok).toBe(false);
  });
});

describe("SaveDocuments", () => {
  it("writes the file in the chosen folder and records only its destination (guards a save that goes elsewhere)", async () => {
    const { source, writer, store, folder, save } = setup();
    source.attach(file("m0", "1", { name: "../etc/invoice.pdf" }), bytes(7, 7));
    folder.choose(ws, "/docs");
    const outcome = unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live()));
    expect(outcome).toEqual({ saved: 1, alreadySaved: 0, failed: 0 });
    expect([...writer.files().keys()]).toEqual(["/docs/invoice.pdf"]);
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

describe("safeFileName", () => {
  it("keeps a plain name and strips paths, dots and control characters (guards writing outside the folder)", () => {
    expect(safeFileName("invoice.pdf")).toBe("invoice.pdf");
    expect(safeFileName("../../etc/passwd")).toBe("passwd");
    expect(safeFileName("C:\\Users\\a\\b.pdf")).toBe("b.pdf");
    expect(safeFileName("..hidden")).toBe("hidden");
    expect(safeFileName("a\u0000b?.pdf")).toBe("a_b_.pdf");
    expect(safeFileName("///")).toBe("document");
    expect(safeFileName("x".repeat(500))).toHaveLength(120);
  });
});
