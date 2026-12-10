import { DOCUMENT_KINDS, type DocumentKind } from "@pochimail/documents/model/document-kind";
import type { DocumentFolders } from "@pochimail/documents/model/folders";
import { DEFAULT_DOCUMENT_LAYOUT } from "@pochimail/documents/model/layout";
import { placementOf } from "@pochimail/documents/policies/placement";
import { createFakeAttachmentSource } from "@pochimail/documents/testing/fake-attachment-source";
import { createFakeFolderWriter } from "@pochimail/documents/testing/fake-folder-writer";
import { createInMemoryAttachmentCatalog } from "@pochimail/documents/testing/in-memory-attachment-catalog";
import { createInMemorySavedDocumentStore } from "@pochimail/documents/testing/in-memory-saved-document-store";
import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { FIXTURE_NOW } from "@pochimail/testing/fixture-mailbox/generator";
import { DEMO_SEED } from "#shared/demo.ts";
import { demoScanPng } from "./demo-scan-png.ts";
import type { DocumentAdapters } from "./documents/document-procedures.ts";

/** What the demo's Documents hold when nothing else is asked: a handful, and a library with many issuers and three years. */
export const DEMO_DOCUMENT_COUNT = { small: 24, full: 2_400 } as const;

/** Folders the demo starts with: a default and a folder of its own for three kinds. */
export const DEMO_DOCUMENT_FOLDERS: DocumentFolders = {
  default: "~/Documents/Pochimail",
  kinds: {
    invoice: "~/Finance/Invoices",
    payslip: "~/Finance/Payslips",
    id: "~/Documents/IDs",
  },
};

/** What the demo's folder dialog picks: as long as a deep real path (about 200 characters), so every place that shows a folder is seen at its worst. */
export const DEMO_CHOSEN_FOLDER = `/Users/demo/${"Archives_and_old_statements/".repeat(6)}Scanned_papers_kept`;

const FIRST = [
  "Harbor",
  "Northwind",
  "Pixel",
  "Atlas",
  "Oak",
  "River",
  "Summit",
  "Cedar",
  "Maple",
  "Lumen",
  "Bright",
  "Common",
] as const;
const SECOND = [
  "Energy",
  "Telecom",
  "Cloud",
  "Water",
  "Insurance",
  "Bank",
  "Mobile",
  "Works",
  "Rail",
  "Care",
  "Home",
  "Air",
] as const;

/** How many of each hundred documents are of a kind, and the file name the kind's keyword goes in: IDs are scans, Other mixes types, the rest PDFs. */
const MIX: readonly {
  kind: DocumentKind;
  share: number;
  file: (n: number, month: string) => string;
}[] = [
  { kind: "invoice", share: 58, file: (n) => `Invoice-${n}.pdf` },
  { kind: "payslip", share: 12, file: (_n, month) => `Payslip-${month}.pdf` },
  { kind: "ticket", share: 12, file: (n) => `Boarding-pass-${n}.pdf` },
  { kind: "contract", share: 7, file: (n) => `Service-contract-${n}.pdf` },
  { kind: "id", share: 3, file: (n) => `Passport-scan-${n}.png` },
  { kind: "other", share: 4, file: (n) => `Brochure-${n}.pdf` },
  { kind: "other", share: 2, file: (n) => `Logo-${n}.png` },
  { kind: "other", share: 1, file: (n) => `Price-list-${n}.xlsx` },
  { kind: "other", share: 1, file: (n) => `Photos-${n}.zip` },
];

interface DemoDocument {
  readonly messageId: MessageId;
  readonly issuer: string;
  readonly domain: string;
  readonly receivedAt: string;
  readonly name: string;
  readonly kind: DocumentKind;
  readonly layout: number;
}

/** The demo's files other than scans and PDFs: only their type and a few bytes matter. */
const OTHER_FILES = {
  xlsx: { base: "spreadsheet" as const, mimeType: "application/vnd.ms-excel" },
  zip: { base: "archive" as const, mimeType: "application/zip" },
};

/** What the demo's provider and folder hold for a file: a scan or a logo is a picture, the rest only need to be files. */
const fileOf = (each: DemoDocument) => {
  const extension = each.name.slice(each.name.lastIndexOf(".") + 1);
  if (extension === "png")
    return {
      base: "image" as const,
      mimeType: "image/png",
      extension,
      bytes: demoScanPng(each.layout),
    };
  const bytes = new TextEncoder().encode(`%PDF-1.4\n% demo ${each.layout}\n`);
  if (extension === "xlsx" || extension === "zip")
    return { ...OTHER_FILES[extension], extension, bytes };
  return { base: "pdf" as const, mimeType: "application/pdf", extension, bytes };
};

/** The kind whose share of a hundred covers `roll`. */
function mixAt(roll: number) {
  let covered = 0;
  for (const entry of MIX) {
    covered += entry.share;
    if (roll < covered) return entry;
  }
  return MIX[0] as (typeof MIX)[number];
}

/** A small repeatable random source: the same demo every time. */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` invented documents: kinds in a fixed mix, issuers from a pool that grows with the count, over up to three years ending at the fixture's today. */
export function demoDocumentList(count: number): DemoDocument[] {
  const random = randomFrom(DEMO_SEED + count);
  const now = new Date(FIXTURE_NOW);
  const years = count > 300 ? [0, 0, 0, 1, 1, 2] : [0];
  const pool = Math.min(
    FIRST.length * SECOND.length,
    Math.max(3, Math.round(Math.sqrt(count) / 1.5)),
  );
  return Array.from({ length: count }, (_, n) => {
    const entry = mixAt(random() * 100);
    const issuerAt = Math.floor(random() ** 2 * pool);
    const first = FIRST[issuerAt % FIRST.length] ?? "Harbor";
    const second =
      SECOND[(issuerAt + DOCUMENT_KINDS.indexOf(entry.kind)) % SECOND.length] ?? "Energy";
    const year = now.getUTCFullYear() - (years[Math.floor(random() * years.length)] ?? 0);
    const lastMonth = year === now.getUTCFullYear() ? now.getUTCMonth() : 11;
    const month = Math.floor(random() * (lastMonth + 1));
    const day = 1 + Math.floor(random() * 27);
    return {
      messageId: `demo-doc-${n + 1}` as MessageId,
      issuer: `${first} ${second}`,
      domain: `${first}-${second}.example`.toLowerCase(),
      receivedAt: new Date(Date.UTC(year, month, day, 9)).toISOString(),
      name: entry.file(n + 1, `${year}-${String(month + 1).padStart(2, "0")}`),
      kind: entry.kind,
      layout: n % 5,
    };
  });
}

/** Messages recorded per call: the demo reads its library at once instead of a batch at a time. */
const RECORD_CHUNK = 5_000;

const hex = (n: number) => n.toString(16).padStart(64, "0");

/** The sender names the demo's mail provider answers for the documents' messages, so a row shows "Harbor Energy". */
export const demoDisplayFields = (documents: readonly DemoDocument[]) =>
  documents.map((each) => ({ id: each.messageId, sender: each.issuer, domain: each.domain }));

/** Marks a third of the first few thousand documents as saved: their files are in the folder, so a scan can be drawn. */
async function saveSome(
  deps: {
    readonly workspaceId: WorkspaceId;
    readonly accountId: AccountId;
    readonly store: ReturnType<typeof createInMemorySavedDocumentStore>;
    readonly writer: ReturnType<typeof createFakeFolderWriter>;
  },
  documents: readonly DemoDocument[],
) {
  for (const [at, each] of documents.slice(0, 3_000).entries()) {
    if (at % 3 !== 0) continue;
    const placed = placementOf({
      layout: DEFAULT_DOCUMENT_LAYOUT,
      kind: each.kind,
      domain: each.domain,
      receivedAt: each.receivedAt,
      extension: fileOf(each).extension,
      accountFolder: "",
    });
    const destination =
      DEMO_DOCUMENT_FOLDERS.kinds[each.kind] ?? DEMO_DOCUMENT_FOLDERS.default ?? "";
    const path = [...placed.segments, placed.fileName].join("/");
    deps.writer.seed(`${destination}/${path}`, fileOf(each).bytes);
    await deps.store.add({
      schemaVersion: 1,
      workspaceId: deps.workspaceId,
      accountId: deps.accountId,
      messageId: each.messageId,
      partId: "1",
      sha256: hex(at),
      destination,
      path,
      tidyRun: null,
      savedAt: each.receivedAt,
    });
  }
}

/**
 * The demo's Documents on the first account: read already (their kinds are the ones their names tell: a test checks), a third of the first few thousand saved with their
 * files on the device, the rest only in the demo's mail. Files are written to a folder that exists only in memory.
 */
export async function createDemoDocuments(options: {
  readonly workspaceId: WorkspaceId;
  readonly accountId: AccountId | undefined;
  readonly documents: readonly DemoDocument[];
}): Promise<DocumentAdapters> {
  const { workspaceId, accountId, documents } = options;
  const source = createFakeAttachmentSource();
  const store = createInMemorySavedDocumentStore();
  const writer = createFakeFolderWriter();
  const catalog = createInMemoryAttachmentCatalog([], store);
  if (accountId !== undefined) {
    for (const each of documents) {
      const file = fileOf(each);
      source.attach(
        {
          messageId: each.messageId,
          partId: "1",
          name: each.name,
          mimeType: file.mimeType,
          sizeBytes: file.bytes.length,
          inline: false,
        },
        file.bytes,
      );
      catalog.addMessage({
        accountId,
        messageId: each.messageId,
        receivedAt: each.receivedAt,
        domain: each.domain,
      });
    }
    for (let from = 0; from < documents.length; from += RECORD_CHUNK) {
      const chunk = documents.slice(from, from + RECORD_CHUNK);
      await catalog.record(
        workspaceId,
        accountId,
        chunk.map((each) => each.messageId),
        chunk.map((each) => {
          const file = fileOf(each);
          return {
            accountId,
            messageId: each.messageId,
            partId: "1",
            kind: file.base,
            documentKind: each.kind,
            mimeType: file.mimeType,
            sizeBytes: file.bytes.length,
            extension: file.extension,
          };
        }),
      );
    }
    await saveSome({ workspaceId, accountId, store, writer }, documents);
  }
  return {
    store,
    catalog,
    attachments: source,
    writer,
    chooseFolder: async () => DEMO_CHOSEN_FOLDER,
  };
}
