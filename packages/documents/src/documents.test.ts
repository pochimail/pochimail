// Guards: documents that are saved twice, saved into the wrong place, listed with logos, or lost on a failed write.

import { createCancelSource } from "@pochimail/kernel/common";
import { Offline, StorageError } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { AttachmentInfo } from "./model/attachment-info.ts";
import { type DocumentFolders, NO_DOCUMENT_FOLDERS, withFolder } from "./model/folders.ts";
import { DEFAULT_DOCUMENT_LAYOUT } from "./model/layout.ts";
import { attachmentCatalogContract } from "./testing/attachment-catalog-contract.ts";
import { attachmentSourceContract } from "./testing/attachment-source-contract.ts";
import { exporterContract } from "./testing/exporter-contract.ts";
import { createFakeAttachmentSource } from "./testing/fake-attachment-source.ts";
import { createFakeExporter } from "./testing/fake-exporter.ts";
import { createFakeFolderWriter } from "./testing/fake-folder-writer.ts";
import { folderWriterContract } from "./testing/folder-writer-contract.ts";
import { createInMemoryAttachmentCatalog } from "./testing/in-memory-attachment-catalog.ts";
import { createInMemorySavedDocumentStore } from "./testing/in-memory-saved-document-store.ts";
import {
  savedDocument,
  savedDocumentStoreContract,
} from "./testing/saved-document-store-contract.ts";
import { ResolveDestinations } from "./use-cases/resolve-destinations.ts";
import { SaveDocuments } from "./use-cases/save-documents.ts";

exporterContract(createFakeExporter);
attachmentSourceContract(() => {
  const source = createFakeAttachmentSource();
  let part = 0;
  return {
    source,
    account: "acc_1" as AccountId,
    attach: (messageId, { name, mimeType, bytes }) =>
      source.attach(
        {
          messageId,
          partId: String(++part),
          name,
          mimeType,
          sizeBytes: bytes.length,
          inline: false,
        },
        bytes,
      ),
  };
});
attachmentCatalogContract(() => {
  const store = createInMemorySavedDocumentStore();
  const catalog = createInMemoryAttachmentCatalog([], store);
  return {
    catalog,
    ws,
    account: a1,
    addMessage: async (message) => catalog.addMessage({ accountId: a1, ...message }),
    markSaved: async (messageId, partId) =>
      void unwrap(
        await store.add(
          savedDocument({ accountId: a1, messageId: messageId as MessageId, partId }),
        ),
      ),
  };
});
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
  const clock = { now: () => new Date("2026-02-02T00:00:00.000Z") };
  const catalog = createInMemoryAttachmentCatalog(
    ["m0", "m1", "m2"].map((messageId) => ({
      accountId: a1,
      messageId,
      receivedAt: "2026-03-12T10:00:00.000Z",
      domain: "amazon.com",
    })),
  );
  let chosen: DocumentFolders = NO_DOCUMENT_FOLDERS;
  const organization = {
    layout: async () => DEFAULT_DOCUMENT_LAYOUT,
    folders: async () => chosen,
    accountFolder: async () => "Account",
  };
  const destinations = new ResolveDestinations({ organization, store });
  const save = new SaveDocuments({
    source,
    store,
    catalog,
    organization,
    writer,
    destinations,
    clock,
  });
  const folders = {
    choose(_ws: WorkspaceId, folder: string) {
      chosen = withFolder(chosen, null, folder);
    },
    chooseFor(kind: Parameters<typeof withFolder>[1], folder: string) {
      chosen = withFolder(chosen, kind, folder);
    },
  };
  return { source, store, writer, folder: folders, catalog, save, destinations };
}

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

  // Guards: a file written while its hash was never recorded, so it is never found as a copy.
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

  it("saves each kind into its own folder without a kind sub-folder, and the rest into the default folder (guards a kind saved to the wrong place)", async () => {
    const { source, writer, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    source.attach(file("m1", "1", { name: "Boarding-pass.pdf" }), bytes(2));
    folder.choose(ws, "/docs");
    folder.chooseFor("invoice", "/finance");
    const outcome = unwrap(
      await save.execute(
        ws,
        [
          { accountId: a1, id: "m0/1" },
          { accountId: a1, id: "m1/1" },
        ],
        live(),
      ),
    );
    expect(outcome.saved).toBe(2);
    expect([...writer.files().keys()].sort()).toEqual([
      "/docs/Tickets/amazon.com/2026/2026-03-12 Amazon ticket.pdf",
      "/finance/amazon.com/2026/2026-03-12 Amazon invoice.pdf",
    ]);
  });

  it("counts a kind without a folder as failed and downloads nothing for it (guards writing nowhere)", async () => {
    const { source, writer, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    source.attach(file("m1", "1", { name: "Boarding-pass.pdf" }), bytes(2));
    folder.chooseFor("invoice", "/finance");
    const outcome = unwrap(
      await save.execute(
        ws,
        [
          { accountId: a1, id: "m0/1" },
          { accountId: a1, id: "m1/1" },
        ],
        live(),
      ),
    );
    expect(outcome).toEqual({ saved: 1, alreadySaved: 0, failed: 1 });
    expect(writer.files().size).toBe(1);
  });

  it("stops when cancelled (guards writing after cancel)", async () => {
    const { source, folder, save } = setup();
    source.attach(file("m0", "1"), bytes(1));
    folder.choose(ws, "/docs");
    const cancel = createCancelSource();
    cancel.abort();
    const stopped = await save.execute(ws, [{ accountId: a1, id: "m0/1" }], cancel.signal);
    expect(!stopped.ok && stopped.error.code).toBe("operation.cancelled");
  });

  it("falls back to the last destination when no default was chosen (guards asking for the folder again after an upgrade)", async () => {
    const { source, store, writer, folder, save, destinations } = setup();
    source.attach(file("m0", "1"), bytes(1));
    folder.choose(ws, "/docs");
    unwrap(await save.execute(ws, [{ accountId: a1, id: "m0/1" }], live()));
    const upgraded = new ResolveDestinations({
      organization: { folders: async () => NO_DOCUMENT_FOLDERS },
      store,
    });
    expect(unwrap(await upgraded.execute(ws)).fallback).toBe("/docs");
    expect(unwrap(await destinations.execute(ws)).fallback).toBe("/docs");
    expect(writer.files().size).toBe(1);
  });
});
