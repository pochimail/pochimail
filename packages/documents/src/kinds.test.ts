// Guards: a document told as the wrong kind, a folder rule that picks the wrong folder, and a tab or a save that disagree with the store.

import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it, vi } from "vitest";
import { type DocumentFolders, NO_DOCUMENT_FOLDERS, withFolder } from "./model/folders.ts";
import { DEFAULT_DOCUMENT_LAYOUT } from "./model/layout.ts";
import { destinationsOf } from "./policies/destination.ts";
import { kindOf } from "./policies/document-kind.ts";
import { createFakeAttachmentSource } from "./testing/fake-attachment-source.ts";
import { createFakeFolderWriter } from "./testing/fake-folder-writer.ts";
import { createInMemoryAttachmentCatalog } from "./testing/in-memory-attachment-catalog.ts";
import { createInMemorySavedDocumentStore } from "./testing/in-memory-saved-document-store.ts";
import { IndexAttachments } from "./use-cases/index-attachments.ts";
import { ListDocumentKinds } from "./use-cases/list-document-kinds.ts";
import { ResolveDestinations } from "./use-cases/resolve-destinations.ts";
import { SaveDocuments } from "./use-cases/save-documents.ts";
import {
  SAVE_LIMIT,
  SaveInProgress,
  type SaveSelection,
  SaveUnsavedDocuments,
} from "./use-cases/save-unsaved-documents.ts";

const ws = "wsp_00000000-0000-4000-8000-0000000000a1" as WorkspaceId;
const a1 = "acc_00000000-0000-4000-8000-0000000000b1" as AccountId;
const live = () => new AbortController().signal;

describe("the kind of a document", () => {
  it.each([
    ["Invoice-2026-01.pdf", "invoice"],
    ["Facture_2026-03.pdf", "invoice"],
    ["領収書.pdf", "invoice"],
    ["Payslip March.pdf", "payslip"],
    ["fiche_de_paie_2026-03.pdf", "payslip"],
    ["給与明細_2026年3月.pdf", "payslip"],
    ["Passport scan.jpg", "id"],
    ["carte d'identité.pdf", "id"],
    ["Lease-agreement.pdf", "contract"],
    ["contrat_bail.pdf", "contract"],
    ["Boarding-pass.pdf", "ticket"],
    ["e-ticket.pdf", "ticket"],
    ["holiday photo.jpg", "other"],
    ["invoice-id-123.pdf", "invoice"],
    ["Pasticcio.pdf", "other"],
  ] as const)("tells %s as %s", (name, kind) => {
    expect(kindOf(name.endsWith(".jpg") ? "image" : "pdf", name)).toBe(kind);
  });

  it("never offers a spreadsheet or an archive as a paper document, nor a file without a name", () => {
    expect(kindOf("spreadsheet", "invoices.xlsx")).toBe("other");
    expect(kindOf("archive", "contracts.zip")).toBe("other");
    expect(kindOf("pdf", null)).toBe("other");
  });
});

describe("where each kind is saved", () => {
  const folders = withFolder(withFolder(NO_DOCUMENT_FOLDERS, null, "/docs"), "invoice", "/finance");

  it("uses a kind's own folder, else the default, else the last save (guards a kind saved to another kind's folder)", () => {
    const own = destinationsOf(folders, "/old");
    expect(own.of.invoice).toEqual({ folder: "/finance", own: true });
    expect(own.of.id).toEqual({ folder: "/docs", own: false });
    expect(destinationsOf(NO_DOCUMENT_FOLDERS, "/old").of.id).toEqual({
      folder: "/old",
      own: false,
    });
    expect(destinationsOf(NO_DOCUMENT_FOLDERS, null).of.id).toBeNull();
    expect(destinationsOf({ default: null, kinds: { id: "/ids" } }, null).of.invoice).toBeNull();
  });

  it("changes one rule at a time and removes it with null (guards Change on one kind altering another)", () => {
    const changed = withFolder(folders, "payslip", "/pay");
    expect(changed.kinds).toEqual({ invoice: "/finance", payslip: "/pay" });
    expect(withFolder(changed, "invoice", null).kinds).toEqual({ payslip: "/pay" });
    expect(withFolder(changed, null, null)).toEqual({ ...changed, default: null });
  });

  it("looks up the last save only when there is no default (guards a stale folder overriding the choice)", async () => {
    const store = createInMemorySavedDocumentStore();
    unwrap(
      await store.add({
        schemaVersion: 1,
        workspaceId: ws,
        accountId: a1,
        messageId: "m1" as never,
        partId: "1",
        sha256: "a".repeat(64),
        destination: "/old",
        path: null,
        savedAt: "2026-01-01T00:00:00.000Z",
      }),
    );
    const resolve = (current: typeof folders) =>
      new ResolveDestinations({ organization: { folders: async () => current }, store });
    expect(unwrap(await resolve(folders).execute(ws)).fallback).toBe("/docs");
    expect(unwrap(await resolve(NO_DOCUMENT_FOLDERS).execute(ws)).fallback).toBe("/old");
  });
});

const message = (
  messageId: string,
  receivedAt: string,
  domain: string | null = "harbor.example",
) => ({
  accountId: a1,
  messageId,
  receivedAt,
  domain,
});

async function library(
  names: Record<string, string>,
  folders: DocumentFolders = { default: "/docs", kinds: {} },
) {
  const source = createFakeAttachmentSource();
  const store = createInMemorySavedDocumentStore();
  const writer = createFakeFolderWriter();
  const catalog = createInMemoryAttachmentCatalog(
    Object.keys(names).map((id, i) => message(id, `2026-0${(i % 9) + 1}-10T10:00:00.000Z`)),
    store,
  );
  Object.entries(names).forEach(([id, name], i) => {
    source.attach(
      {
        messageId: id,
        partId: "1",
        name,
        mimeType: "application/pdf",
        sizeBytes: 3,
        inline: false,
      },
      new Uint8Array([i + 1]),
    );
  });
  while (unwrap(await new IndexAttachments({ catalog, source }).execute(ws, a1, live())).more);
  const organization = {
    layout: async () => DEFAULT_DOCUMENT_LAYOUT,
    folders: async () => folders,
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
    clock: { now: () => new Date("2026-04-01T00:00:00.000Z") },
  });
  return { catalog, store, writer, destinations, save };
}

describe("the Documents library", () => {
  it("indexes the kind told from the name and shows all six kinds, with 0 for the empty ones (guards a missing tab)", async () => {
    const { catalog, destinations, writer } = await library({
      m1: "Invoice.pdf",
      m2: "Payslip.pdf",
      m3: "Invoice 2.pdf",
    });
    const kinds = unwrap(
      await new ListDocumentKinds({ catalog, destinations, writer }).execute(ws, [a1]),
    );
    expect(kinds.kinds.map((k) => [k.kind, k.count, k.saved])).toEqual([
      ["invoice", 2, 0],
      ["payslip", 1, 0],
      ["id", 0, 0],
      ["contract", 0, 0],
      ["ticket", 0, 0],
      ["other", 0, 0],
    ]);
    expect(kinds.fallback).toBe("/docs");
    expect(kinds.kinds[0]?.destination).toEqual({ folder: "/docs", own: false });
    expect(kinds.unread).toBe(0);
    expect(kinds.unreachable).toBeNull();
  });

  it("names the first chosen folder that can't be reached, and which kind it holds (guards saving into a folder that is gone)", async () => {
    const { catalog, destinations, writer } = await library(
      { m1: "Invoice.pdf" },
      { default: "/docs", kinds: { invoice: "/backup" } },
    );
    const list = new ListDocumentKinds({ catalog, destinations, writer });
    writer.unplug("/docs");
    expect(unwrap(await list.execute(ws, [a1])).unreachable).toEqual({
      folder: "/docs",
      kind: null,
    });
    writer.unplug("/backup");
    expect(unwrap(await list.execute(ws, [a1])).unreachable).toEqual({
      folder: "/backup",
      kind: "invoice",
    });
  });

  it("saves only what is not saved, into the kind's folder, and refuses when a kind has no folder (guards saving twice, nowhere, or more than the one asked for)", async () => {
    const { catalog, store, writer, destinations, save } = await library(
      { m1: "Invoice.pdf", m2: "Boarding-pass.pdf" },
      { default: null, kinds: { invoice: "/finance" } },
    );
    const everything = new SaveUnsavedDocuments({ catalog, destinations, save });
    const refused = await everything.execute(ws, { accountIds: [a1] }, live());
    expect(!refused.ok && refused.error.code).toBe("domain.invalid_state");
    expect(writer.files().size).toBe(0);
    const one = { accountIds: [a1], fileId: "m1/1" };
    const done = unwrap(await everything.execute(ws, one, live()));
    expect(done).toEqual({ saved: 1, alreadySaved: 0, failed: 0, next: null });
    expect([...writer.files().keys()]).toEqual([
      "/finance/harbor.example/2026/2026-01-10 Harbor invoice.pdf",
    ]);
    expect(unwrap(await store.savedFrom(ws, a1, ["m1" as never])).size).toBe(1);
    const again = unwrap(await everything.execute(ws, one, live()));
    expect(again).toEqual({ saved: 0, alreadySaved: 0, failed: 0, next: null });
  });

  // Guards: a Save all that takes the same newest documents again and again, so older ones are never saved and failures are counted twice.
  it("tries each document once over the goes, failures included", async () => {
    const total = SAVE_LIMIT * 2 + 5;
    const names = Object.fromEntries(
      Array.from({ length: total }, (_, i) => [`m${i}`, "Invoice.pdf"]),
    );
    const { catalog, destinations } = await library(names);
    const tried: string[] = [];
    const everything = new SaveUnsavedDocuments({
      catalog,
      destinations,
      save: {
        execute: async (_ws, items) => {
          tried.push(...items.map((item) => item.id));
          return ok({ saved: 0, alreadySaved: 0, failed: items.length });
        },
      },
    });
    let failed = 0;
    let after: SaveSelection["after"];
    for (let goes = 0; goes < 10; goes += 1) {
      const batch = unwrap(await everything.execute(ws, { accountIds: [a1], after }, live()));
      failed += batch.failed;
      if (batch.next === null) break;
      after = batch.next;
    }
    expect(tried).toHaveLength(total);
    expect(new Set(tried).size).toBe(total);
    expect(failed).toBe(total);
  });

  // Guards: a second Save all started while one runs, writing the same content twice.
  it("refuses a second save while one runs", async () => {
    const { catalog, destinations } = await library({ m1: "Invoice.pdf" });
    let finish: (() => void) | undefined;
    const everything = new SaveUnsavedDocuments({
      catalog,
      destinations,
      save: {
        execute: () =>
          new Promise((resolve) => {
            finish = () => resolve(ok({ saved: 1, alreadySaved: 0, failed: 0 }));
          }),
      },
    });
    const first = everything.execute(ws, { accountIds: [a1] }, live());
    await vi.waitFor(() => expect(finish).toBeDefined());
    const second = await everything.execute(ws, { accountIds: [a1] }, live());
    expect(second.ok ? null : second.error).toBeInstanceOf(SaveInProgress);
    finish?.();
    expect(unwrap(await first).saved).toBe(1);
  });
});
