// Guards: files dumped loose, named after the sender's raw file name, saved twice, lost by Tidy or its undo, and kinds,
// versions or the backfill that decide what Documents shows.

import type { CancelSignal } from "@pochimail/kernel/common";
import { Offline } from "@pochimail/kernel/errors";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { AttachmentInfo } from "./model/attachment-info.ts";
import { DEFAULT_DOCUMENT_LAYOUT } from "./model/layout.ts";
import { baseKindOf, extensionOf, kindOf } from "./policies/document-kind.ts";
import { placementOf } from "./policies/placement.ts";
import { versionKey } from "./policies/version-key.ts";
import { createFakeAttachmentSource } from "./testing/fake-attachment-source.ts";
import { createFakeFolderWriter } from "./testing/fake-folder-writer.ts";
import { createInMemoryAttachmentCatalog } from "./testing/in-memory-attachment-catalog.ts";
import { createInMemorySavedDocumentStore } from "./testing/in-memory-saved-document-store.ts";
import { FolderChoice } from "./use-cases/folder-choice.ts";
import { IndexAttachments } from "./use-cases/index-attachments.ts";
import { ListDocumentFiles } from "./use-cases/list-document-files.ts";
import { ListDuplicates } from "./use-cases/list-duplicates.ts";
import { SaveDocuments } from "./use-cases/save-documents.ts";
import { TidyDocuments } from "./use-cases/tidy-documents.ts";
import { UntidyDocuments } from "./use-cases/untidy-documents.ts";

const ws = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const a1 = "acc_00000000-0000-4000-8000-0000000000b1" as AccountId;
const live = () => new AbortController().signal;
const bytes = (...n: number[]) => new Uint8Array(n);
const info = (
  messageId: string,
  name: string,
  over: Partial<AttachmentInfo> = {},
): AttachmentInfo => ({
  messageId,
  partId: "1",
  name,
  mimeType: "application/pdf",
  sizeBytes: 3,
  inline: false,
  ...over,
});
const received = (
  messageId: string,
  receivedAt: string,
  domain: string | null = "amazon.co.uk",
) => ({
  accountId: a1,
  messageId,
  receivedAt,
  domain,
});

function setup(messages = [received("m1", "2026-03-12T10:00:00.000Z")]) {
  const source = createFakeAttachmentSource();
  const store = createInMemorySavedDocumentStore();
  const writer = createFakeFolderWriter();
  const catalog = createInMemoryAttachmentCatalog(messages);
  const folder = new FolderChoice({ store });
  folder.choose(ws, "/docs");
  const organization = {
    layout: async () => DEFAULT_DOCUMENT_LAYOUT,
    accountFolder: async () => "Account",
  };
  const clock = { now: () => new Date("2026-04-01T00:00:00.000Z") };
  const save = new SaveDocuments({ source, store, catalog, organization, writer, folder, clock });
  return { source, store, writer, catalog, folder, organization, save };
}

describe("kinds, names and versions", () => {
  // Guards: an invoice shown as a plain PDF, or a spreadsheet filed as Other.
  it("tells the kind from MIME type and extension, and an invoice from its live name", () => {
    expect(baseKindOf("application/octet-stream", "xlsx")).toBe("spreadsheet");
    expect(baseKindOf("application/zip", "zip")).toBe("archive");
    expect(baseKindOf("image/png", "png")).toBe("image");
    expect(baseKindOf("application/vnd.ms-excel", "bin")).toBe("spreadsheet");
    expect(baseKindOf("application/x-7z-compressed", "bin")).toBe("archive");
    expect(baseKindOf("text/plain", "txt")).toBe("other");
    expect(kindOf("pdf", "Facture_2026-03.pdf")).toBe("invoice");
    expect(kindOf("pdf", "contract.pdf")).toBe("pdf");
    expect(kindOf("archive", "invoices.zip")).toBe("archive");
    expect(extensionOf("Report.FINAL.PDF")).toBe("pdf");
    expect(extensionOf("noextension")).toBe("");
  });

  // Guards: versions of one document listed as separate rows, two different documents stacked together, or a number dropped.
  it("gives the same key to dates, v2 and (1) variants only, and keeps other numbers", () => {
    const key = versionKey("Contract v2 (1) 2026-03-12.pdf");
    expect(versionKey("Contract.pdf")).toBe(key);
    expect(versionKey("contract final.pdf")).toBe(key);
    expect(versionKey("Lease.pdf")).not.toBe(key);
    expect(versionKey("contract final 2025.pdf")).not.toBe(key);
    expect(versionKey("Invoice 77.pdf")).not.toBe(versionKey("Invoice 78.pdf"));
    expect(versionKey("Invoice 77 (1).pdf")).toBe(versionKey("Invoice 77.pdf"));
    expect(versionKey("Contract_v1.pdf")).toBe(versionKey("Contract_v2.pdf"));
    expect(versionKey("Report_2026-03-12.pdf")).toBe(versionKey("Report_2026-04-01.pdf"));
  });

  // Guards: a file name that carries the attachment's own name, or a path outside the layout.
  it("builds Kind/Sender/Year and a generated name, honouring the layout", () => {
    const facts = {
      layout: DEFAULT_DOCUMENT_LAYOUT,
      kind: "invoice" as const,
      domain: "amazon.co.uk",
      receivedAt: "2026-03-12T10:00:00.000Z",
      extension: "pdf",
      accountFolder: "Home",
    };
    expect(placementOf(facts)).toEqual({
      segments: ["Invoices", "amazon.co.uk", "2026"],
      fileName: "2026-03-12 Amazon invoice.pdf",
    });
    const flat = placementOf({
      ...facts,
      layout: { perAccount: true, byKind: false, bySender: false, byYear: true },
    });
    expect(flat.segments).toEqual(["Home", "2026"]);
  });
});

describe("organized saving and Tidy", () => {
  // Guards: identical content written twice, a file name that leaks the attachment's, a clash replacing a file.
  it("keeps same-day files apart and writes an identical hash once, recording the hash in the catalog", async () => {
    const { source, writer, save } = setup();
    source.attach(info("m1", "secret-name.pdf"), bytes(1));
    source.attach({ ...info("m1", "other.pdf"), partId: "2" }, bytes(2));
    source.attach({ ...info("m1", "same-again.pdf"), partId: "3" }, bytes(1));
    const outcome = unwrap(
      await save.execute(
        ws,
        ["1", "2", "3"].map((part) => ({ accountId: a1, id: `m1/${part}` })),
        live(),
      ),
    );
    expect(outcome).toEqual({ saved: 2, alreadySaved: 1, failed: 0 });
    expect([...writer.files().keys()].sort()).toEqual([
      "/docs/PDFs/amazon.co.uk/2026/2026-03-12 Amazon document (1).pdf",
      "/docs/PDFs/amazon.co.uk/2026/2026-03-12 Amazon document.pdf",
    ]);
  });

  // Guards: Tidy touching a file Pochimail did not save, or an undo that loses a file.
  it("moves only files recorded by hash into the structure, and undo puts them back", async () => {
    const { store, writer, catalog, folder, organization } = setup();
    writer.seed("/docs/scan.pdf", bytes(5));
    writer.seed("/docs/mine.txt", bytes(6));
    const hash = unwrap(await writer.sha256Of("/docs", "scan.pdf"));
    unwrap(
      await store.add({
        schemaVersion: 1,
        workspaceId: ws,
        accountId: a1,
        messageId: "m1" as MessageId,
        partId: "1",
        sha256: hash,
        destination: "/docs",
        path: null,
        tidyRun: null,
        savedAt: "2026-01-01T00:00:00.000Z",
      }),
    );
    const tidy = new TidyDocuments({ store, catalog, writer, folder, organization });
    const done = unwrap(await tidy.execute(ws, "run-1", live()));
    expect(done).toEqual({ moved: 1, messageIds: ["m1"] });
    expect([...writer.files().keys()].sort()).toEqual([
      "/docs/PDFs/amazon.co.uk/2026/2026-03-12 Amazon document.pdf",
      "/docs/mine.txt",
    ]);
    expect(unwrap(await tidy.execute(ws, "run-2", live())).moved).toBe(0);
    const undone = unwrap(
      await new UntidyDocuments({ store, writer }).execute(ws, "run-1", live()),
    );
    expect(undone.restored).toBe(1);
    expect([...writer.files().keys()].sort()).toEqual([
      "/docs/2026-03-12 Amazon document.pdf",
      "/docs/mine.txt",
    ]);
    expect(unwrap(await store.ofTidyRun(ws, "run-1"))).toEqual([]);
  });
});

describe("backfill and listing", () => {
  // Guards: a backfill that stores names, never finishes, or repeats messages it already read.
  it("reads bounded batches, stores only metadata, and resumes", async () => {
    const messages = Array.from({ length: 30 }, (_, i) =>
      received(`m${i}`, "2026-03-12T10:00:00.000Z"),
    );
    const { source, catalog } = setup(messages);
    for (let i = 0; i < 30; i += 1) source.attach(info(`m${i}`, "Invoice.pdf"), bytes(i));
    const index = new IndexAttachments({ catalog, source });
    expect(unwrap(await index.execute(ws, a1, live()))).toEqual({ indexed: 25, more: true });
    expect(unwrap(await index.execute(ws, a1, live()))).toEqual({ indexed: 5, more: false });
    expect(unwrap(await index.execute(ws, a1, live()))).toEqual({ indexed: 0, more: false });
    const stored = unwrap(await catalog.files(ws, { accountIds: [a1] }, { offset: 0, limit: 100 }));
    expect(stored).toHaveLength(30);
    expect(JSON.stringify(stored)).not.toContain("Invoice");
  });

  // Guards: a backfill that fails to store the MIME header a provider sent at its own length.
  it("cuts a long MIME type to the column's 255 characters", async () => {
    const { source, catalog } = setup();
    source.attach(info("m1", "x.pdf", { mimeType: `application/pdf${"x".repeat(300)}` }), bytes(1));
    await new IndexAttachments({ catalog, source }).execute(ws, a1, live());
    const [stored] = unwrap(await catalog.files(ws, { accountIds: [a1] }, { offset: 0, limit: 1 }));
    expect(stored?.mimeType).toHaveLength(255);
  });

  // Guards: files of unknown senders stacked as versions of one document.
  it("never stacks versions when the sender domain is unknown", async () => {
    const messages = [
      received("m1", "2026-03-12T10:00:00.000Z", null),
      received("m2", "2026-02-12T10:00:00.000Z", null),
    ];
    const { source, catalog } = setup(messages);
    source.attach(info("m1", "Contract v1.pdf"), bytes(1));
    source.attach(info("m2", "Contract v2.pdf"), bytes(2));
    await new IndexAttachments({ catalog, source }).execute(ws, a1, live());
    const all = unwrap(
      await new ListDocumentFiles({ catalog, source }).execute(
        ws,
        { filter: { accountIds: [a1] }, offset: 0 },
        live(),
      ),
    );
    expect(all.files).toHaveLength(2);
  });

  // Guards: versions listed as separate rows, a PDF not named like an invoice shown as one, a failed provider hiding the list.
  it("stacks versions, tells invoices by live name, and still lists without a provider", async () => {
    const messages = [
      received("m1", "2026-03-12T10:00:00.000Z"),
      received("m2", "2026-02-12T10:00:00.000Z"),
      received("m3", "2026-01-12T10:00:00.000Z"),
    ];
    const { source, catalog } = setup(messages);
    source.attach(info("m1", "Contract v2.pdf"), bytes(1));
    source.attach(info("m2", "Contract v1.pdf"), bytes(2));
    source.attach(info("m3", "Invoice 77.pdf"), bytes(3));
    await new IndexAttachments({ catalog, source }).execute(ws, a1, live());
    const list = new ListDocumentFiles({ catalog, source });
    const all = unwrap(await list.execute(ws, { filter: { accountIds: [a1] }, offset: 0 }, live()));
    expect(all.files.map((f) => [f.kind, f.versions.length])).toEqual([
      ["pdf", 2],
      ["invoice", 1],
    ]);
    const invoices = unwrap(
      await list.execute(ws, { filter: { accountIds: [a1] }, kind: "invoice", offset: 0 }, live()),
    );
    expect(invoices.files.map((f) => f.id)).toEqual(["m3/1"]);
    source.faults.failWith(new Offline(), { times: 5 });
    const offline = unwrap(
      await list.execute(ws, { filter: { accountIds: [a1] }, offset: 0 }, live()),
    );
    expect(offline.files.every((f) => f.name === null && f.kind === "pdf")).toBe(true);
  });
});

describe("cancelling and duplicates", () => {
  // Guards: a cancelled backfill or list reported as success or empty, and a duplicates list that is not passed through.
  it("stops with Cancelled and lists duplicates from the catalog", async () => {
    const { source, catalog } = setup();
    source.attach(info("m1", "a.pdf"), bytes(1));
    const stop = new AbortController();
    stop.abort();
    const indexed = await new IndexAttachments({ catalog, source }).execute(ws, a1, stop.signal);
    expect(!indexed.ok && indexed.error.code).toBe("operation.cancelled");
    await new IndexAttachments({ catalog, source }).execute(ws, a1, live());
    const listed = await new ListDocumentFiles({ catalog, source }).execute(
      ws,
      { filter: { accountIds: [a1] }, offset: 0 },
      stop.signal,
    );
    expect(!listed.ok && listed.error.code).toBe("operation.cancelled");
    expect(
      unwrap(await new ListDuplicates({ catalog }).execute(ws, [a1], { offset: 0, limit: 5 })),
    ).toEqual([]);
  });

  // Guards: a list that keeps reading live names after the screen has given up.
  it("stops between pages when the signal aborts", async () => {
    const messages = Array.from({ length: 60 }, (_, i) =>
      received(`m${i}`, "2026-03-12T10:00:00.000Z"),
    );
    const { source, catalog } = setup(messages);
    for (let i = 0; i < 60; i += 1) source.attach(info(`m${i}`, "Report.pdf"), bytes(i));
    const index = new IndexAttachments({ catalog, source });
    for (let i = 0; i < 3; i += 1) await index.execute(ws, a1, live());
    const stop = new AbortController();
    const aborting = {
      ...source,
      list: async (accountId: AccountId, messageIds: readonly string[], signal: CancelSignal) => {
        const listed = await source.list(accountId, messageIds, signal);
        stop.abort();
        return listed;
      },
    };
    const listed = await new ListDocumentFiles({ catalog, source: aborting }).execute(
      ws,
      { filter: { accountIds: [a1] }, kind: "invoice", offset: 0 },
      stop.signal,
    );
    expect(!listed.ok && listed.error.code).toBe("operation.cancelled");
  });
});

describe("paging", () => {
  // Guards: a list that never ends, drops files between pages, or stops at the first page.
  it("pages the stored files and says where the next page starts", async () => {
    const messages = Array.from({ length: 60 }, (_, i) =>
      received(`m${i}`, `2026-03-${String(10 + (i % 18)).padStart(2, "0")}T10:00:00.000Z`),
    );
    const { source, catalog } = setup(messages);
    for (let i = 0; i < 60; i += 1) source.attach(info(`m${i}`, "Report.pdf"), bytes(i));
    const index = new IndexAttachments({ catalog, source });
    await index.execute(ws, a1, live());
    await index.execute(ws, a1, live());
    await index.execute(ws, a1, live());
    const list = new ListDocumentFiles({ catalog, source });
    const first = unwrap(
      await list.execute(ws, { filter: { accountIds: [a1] }, offset: 0 }, live()),
    );
    expect(first.nextOffset).toBe(50);
    const rest = unwrap(
      await list.execute(ws, { filter: { accountIds: [a1] }, offset: 50 }, live()),
    );
    expect(rest.nextOffset).toBeNull();
    expect(
      first.files.flatMap((f) => f.versions).length + rest.files.flatMap((f) => f.versions).length,
    ).toBe(60);
  });

  // Guards: one request reading hundreds of live names instead of stopping and continuing from nextOffset.
  it("reads at most 100 rows per request and continues from nextOffset", async () => {
    const messages = Array.from({ length: 150 }, (_, i) =>
      received(`m${i}`, "2026-03-12T10:00:00.000Z"),
    );
    const { source, catalog } = setup(messages);
    for (let i = 0; i < 150; i += 1) source.attach(info(`m${i}`, "Report.pdf"), bytes(i));
    const index = new IndexAttachments({ catalog, source });
    for (let i = 0; i < 6; i += 1) await index.execute(ws, a1, live());
    let read = 0;
    const counted = {
      ...source,
      list: async (accountId: AccountId, messageIds: readonly string[], signal: CancelSignal) => {
        read += messageIds.length;
        return source.list(accountId, messageIds, signal);
      },
    };
    const list = new ListDocumentFiles({ catalog, source: counted });
    const first = unwrap(
      await list.execute(ws, { filter: { accountIds: [a1] }, kind: "invoice", offset: 0 }, live()),
    );
    expect(first.nextOffset).toBe(100);
    expect(read).toBe(100);
    const rest = unwrap(
      await list.execute(
        ws,
        { filter: { accountIds: [a1] }, kind: "invoice", offset: first.nextOffset ?? 0 },
        live(),
      ),
    );
    expect(rest.nextOffset).toBeNull();
    expect(read).toBe(150);
  });
});
