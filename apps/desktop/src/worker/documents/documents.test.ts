import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { jpegHeader } from "@pochimail/documents/testing/picture-headers";
import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  type RuntimeHarness,
  startRuntimeHarness,
} from "../../test-support/accounts-runtime-harness.ts";

afterEach(closeHarnesses);

const ADDRESS = "first@example.test";
const OTHER = "second@example.test";
const NAME_MARKER = "MARKER-ATTACHMENT-NAME";
const folders: string[] = [];
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-saved-"));
  folders.push(dir);
  return dir;
};

/** Every file under a folder, as a path relative to it, with "/" on every system. */
const filesIn = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name)
        .slice(dir.length + 1)
        .split(sep)
        .join("/"),
    )
    .sort();
const PDF_PATH = "Other/Unknown sender/2026/2026-01-02 Unknown sender document.pdf";
const IMAGE_PATH = "Other/Unknown sender/2026/2026-01-02 Unknown sender document.jpg";

const message = (id: string, day: number, owner: string) => ({
  id,
  threadId: `t-${id}`,
  receivedAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
  from: "sender@example.test",
  to: [owner],
  subject: "Subject",
  snippet: "Snippet",
  hasListUnsubscribe: false,
  opened: true,
});
const pdf = (n: number) => new Uint8Array(2000).fill(n);
const SCAN = jpegHeader(1200, 1600, 50_000);

/** Reads the attachments of the mail stored so far, as the screen does while emails with a document are unread. */
const indexAll = async (h: RuntimeHarness, accountId: string) => {
  for (let more = true; more; ) more = (await h.client.call("documents.index", { accountId })).more;
};

/** One scanned account whose first message carries a PDF, a logo, a signature image, a pixel and a photo. */
const scannedMailbox = async (address = ADDRESS) => {
  const h = await startRuntimeHarness();
  const gmail = h.mailbox(address);
  gmail.add(message("m1", 2, address));
  gmail.attach("m1", { name: `${NAME_MARKER}.pdf`, mimeType: "application/pdf", bytes: pdf(1) });
  gmail.attach("m1", { name: "logo.png", mimeType: "image/png", bytes: new Uint8Array(3000) });
  gmail.attach("m1", {
    name: "signature.png",
    mimeType: "image/png",
    bytes: new Uint8Array(90_000),
    inline: true,
  });
  gmail.attach("m1", { name: "pixel.gif", mimeType: "image/gif", bytes: new Uint8Array(43) });
  gmail.attach("m1", { name: "scan.jpg", mimeType: "image/jpeg", bytes: SCAN });
  const accountId = await h.connect(address);
  await eventually(() =>
    expect(h.events).toContainEqual(expect.objectContaining({ type: "ScanCompleted", accountId })),
  );
  await indexAll(h, accountId);
  return { h, gmail, accountId };
};

const kindsOf = (h: RuntimeHarness, accountIds: string[]) =>
  h.client.call("documents.kinds", { accountIds });
const countOf = async (h: RuntimeHarness, accountIds: string[], kind: string) =>
  (await kindsOf(h, accountIds)).kinds.find((k) => k.kind === kind);
const chooseFolder = async (h: RuntimeHarness, target: string, kind: "invoice" | null = null) => {
  h.pickFolder(target);
  await h.client.call("documents.chooseFolder", { kind });
};
const chooseDefault = (h: RuntimeHarness, target: string) => chooseFolder(h, target);

describe("documents over the real worker", () => {
  // Guards: counts that include the logo and the pixel, name a file, or need the provider.
  it("counts the real documents per kind and no file name, while Gmail cannot be reached", async () => {
    const { h, accountId } = await scannedMailbox();
    h.setGmailOffline(true);
    const found = await kindsOf(h, [accountId]);
    expect(found.kinds.map((k) => [k.kind, k.count, k.saved])).toEqual([
      ["invoice", 0, 0],
      ["payslip", 0, 0],
      ["id", 0, 0],
      ["contract", 0, 0],
      ["ticket", 0, 0],
      ["other", 2, 0],
    ]);
    expect(found).toMatchObject({
      fallback: null,
      unread: 0,
      folders: { default: null, kinds: {} },
    });
    expect(JSON.stringify(found)).not.toContain(NAME_MARKER);
  });

  // Guards: a save that goes elsewhere, a duplicate on disk, logos saved as documents, or no "saved" count afterwards.
  it("saves the unsaved documents into the chosen folder, once for the same file, and counts them saved", async () => {
    const { h, gmail, accountId } = await scannedMailbox();
    const target = folder();
    await chooseDefault(h, target);
    expect(await h.client.call("documents.save", { accountIds: [accountId] })).toEqual({
      status: "done",
      saved: 2,
      alreadySaved: 0,
      failed: 0,
      next: null,
    });
    expect(filesIn(target)).toEqual([IMAGE_PATH, PDF_PATH]);
    expect(readFileSync(join(target, PDF_PATH))).toEqual(Buffer.from(pdf(1)));
    expect(await countOf(h, [accountId], "other")).toMatchObject({ count: 2, saved: 2 });

    // The same bytes arrive in another message: written once, and the answer says so.
    gmail.add(message("m2", 3, ADDRESS));
    gmail.attach("m2", { name: "copy.pdf", mimeType: "application/pdf", bytes: pdf(1) });
    await h.client.call("scan.start", { accountId });
    await h.idle();
    await indexAll(h, accountId);
    expect(await countOf(h, [accountId], "other")).toMatchObject({ count: 3, saved: 2 });
    const again = await h.client.call("documents.save", { accountIds: [accountId] });
    expect(again).toEqual({ status: "done", saved: 0, alreadySaved: 1, failed: 0, next: null });
    expect(filesIn(target)).toEqual([IMAGE_PATH, PDF_PATH]);
  });

  // Guards: a kind saved into the default folder instead of its own, or into a kind sub-folder of its own folder.
  it("saves a kind into its own folder and everything else into the default folder", async () => {
    const { h, gmail, accountId } = await scannedMailbox();
    gmail.add(message("m3", 4, ADDRESS));
    gmail.attach("m3", { name: "Invoice-2026.pdf", mimeType: "application/pdf", bytes: pdf(3) });
    await h.client.call("scan.start", { accountId });
    await h.idle();
    await indexAll(h, accountId);
    const target = folder();
    const finance = folder();
    await chooseDefault(h, target);
    await chooseFolder(h, finance, "invoice");
    const found = await kindsOf(h, [accountId]);
    expect(found.kinds.find((k) => k.kind === "invoice")?.destination).toEqual({
      folder: finance,
      own: true,
    });
    expect(found.kinds.find((k) => k.kind === "ticket")?.destination).toEqual({
      folder: target,
      own: false,
    });
    await h.client.call("documents.save", { accountIds: [accountId] });
    expect(filesIn(finance)).toEqual(["Unknown sender/2026/2026-01-04 Unknown sender invoice.pdf"]);
    expect(filesIn(target)).toEqual([IMAGE_PATH, PDF_PATH]);
  });

  // Guards: a document marked saved when the file could not be written.
  it("reports a failed write and marks nothing saved", async () => {
    const { h, accountId } = await scannedMailbox();
    await chooseDefault(h, join(folder(), "does-not-exist"));
    expect(await h.client.call("documents.save", { accountIds: [accountId] })).toEqual({
      status: "done",
      saved: 0,
      alreadySaved: 0,
      failed: 2,
      next: null,
    });
    expect(await countOf(h, [accountId], "other")).toMatchObject({ saved: 0 });
  });

  // Guards: saving with no folder choosing one silently, or a cancelled dialog being stored as a folder.
  it("asks for a folder first, and a cancelled dialog keeps none", async () => {
    const { h, accountId } = await scannedMailbox();
    h.pickFolder(null);
    await h.client.call("documents.chooseFolder", { kind: null });
    expect(await h.client.call("documents.save", { accountIds: [accountId] })).toEqual({
      status: "no-folder",
    });
  });

  // Guards: the window naming any path as a save destination without the folder dialog.
  it("takes folders only from the dialog, never from a settings update", async () => {
    const { h, accountId } = await scannedMailbox();
    await h.client.call("settings.update", {
      documentFolders: { default: folder(), kinds: {} },
    } as never);
    expect((await kindsOf(h, [accountId])).folders).toEqual({ default: null, kinds: {} });
  });

  // Guards: a stale account id, or another account's documents leaking into the counts.
  it("counts only the accounts asked for", async () => {
    const { h, accountId } = await scannedMailbox();
    const other = h.mailbox(OTHER);
    other.add(message("o1", 2, OTHER));
    other.attach("o1", { name: "other.pdf", mimeType: "application/pdf", bytes: pdf(7) });
    const otherId = await h.connect(OTHER);
    await eventually(() =>
      expect(h.events).toContainEqual(
        expect.objectContaining({ type: "ScanCompleted", accountId: otherId }),
      ),
    );
    await indexAll(h, otherId);
    expect((await countOf(h, [otherId], "other"))?.count).toBe(1);
    expect((await countOf(h, [accountId, otherId], "other"))?.count).toBe(3);
    expect((await countOf(h, ["not-an-account"], "other"))?.count).toBe(0);
  });

  // Guards: a thumbnail of a file that is not on this device, of a PDF, or of a different file than the issuer's newest saved picture.
  it("lists the issuer's months and answers the bytes of a saved picture only", async () => {
    const { h, accountId } = await scannedMailbox();
    const page = await h.client.call("documents.issuers", {
      accountIds: [accountId],
      kind: "other",
    });
    expect(page.year).toBe("2026");
    expect(page.issuers.map((i) => [i.domain, i.count, i.saved, i.preview])).toEqual([
      ["", 2, 0, null],
    ]);
    expect(page.issuers[0]?.months[0]).toEqual({ count: 2, saved: 0 });

    await chooseDefault(h, folder());
    await h.client.call("documents.save", { accountIds: [accountId] });
    const saved = await h.client.call("documents.issuers", {
      accountIds: [accountId],
      kind: "other",
    });
    const preview = saved.issuers[0]?.preview;
    expect(preview).not.toBeNull();
    expect(await h.client.call("documents.preview", { accountId, id: preview?.id ?? "" })).toEqual({
      status: "ok",
      base64: Buffer.from(SCAN).toString("base64"),
    });
    expect(await h.client.call("documents.preview", { accountId, id: "m1/99" })).toEqual({
      status: "none",
    });
  });

  // Guards: an attachment name or byte in the database, and saved files touched when an account is removed.
  it("keeps no name or byte in the database, and removing the account leaves the saved files", async () => {
    const { h, accountId } = await scannedMailbox();
    const target = folder();
    await chooseDefault(h, target);
    await h.client.call("documents.save", { accountIds: [accountId] });
    const tables = h.sql("SELECT name FROM sqlite_master WHERE type = 'table'") as {
      name: string;
    }[];
    const dump = JSON.stringify(tables.map(({ name }) => h.sql(`SELECT * FROM "${name}"`)));
    expect(dump).not.toContain(NAME_MARKER);
    expect(h.sql("SELECT sha256 FROM saved_document")).toHaveLength(2);

    await h.client.call("accounts.remove", { accountId });
    expect(h.sql("SELECT * FROM saved_document")).toEqual([]);
    expect(existsSync(join(target, PDF_PATH))).toBe(true);
  });
});

describe("library over the real worker", () => {
  // Guards: a backfill that stores a name, or a list that cannot show the live name.
  it("keeps no name for the mail already stored, and lists files with their live names", async () => {
    const { h, accountId } = await scannedMailbox();
    const dump = JSON.stringify(h.sql("SELECT * FROM attachment"));
    expect(dump).not.toContain(NAME_MARKER);
    expect(h.sql("SELECT document_kind FROM attachment")).toEqual([
      { document_kind: "other" },
      { document_kind: "other" },
    ]);
    const files = await h.client.call("documents.files", { accountIds: [accountId] });
    expect(files.files.map((f) => [f.kind, f.name])).toEqual(
      expect.arrayContaining([
        ["other", `${NAME_MARKER}.pdf`],
        ["other", "scan.jpg"],
      ]),
    );
    h.setGmailOffline(true);
    const offline = await h.client.call("documents.files", {
      accountIds: [accountId],
      kind: "other",
    });
    expect(offline.files.map((f) => f.name)).toEqual([null, null]);
  });

  // Guards: Tidy moving a file Pochimail did not save, a missing Activity entry, or an Undo that loses files.
  it("tidies loose saved files, lists it in Activity, and Undo puts them back", async () => {
    const { h, accountId } = await scannedMailbox();
    const target = folder();
    await chooseDefault(h, target);
    await h.client.call("documents.save", { accountIds: [accountId] });
    // As an older build saved them: loose in the folder, under the attachment's own name.
    h.sql("UPDATE saved_document SET path = NULL");
    renameSync(join(target, PDF_PATH), join(target, "old name.pdf"));
    renameSync(join(target, IMAGE_PATH), join(target, "old scan.jpg"));
    rmSync(join(target, "Other"), { recursive: true });
    writeFileSync(join(target, "mine.txt"), "not saved by Pochimail");

    expect(await h.client.call("documents.tidy")).toEqual({
      status: "done",
      moved: 2,
      logged: true,
    });
    expect(filesIn(target)).toEqual([IMAGE_PATH, PDF_PATH, "mine.txt"]);
    const activity = await h.client.call("activity.list", { accountIds: [accountId] });
    const entry = activity.entries[0];
    expect(entry).toMatchObject({ kind: "other", outcome: "applied", undo: "available" });

    const undone = await h.client.call("cleanup.undo", { actionId: entry?.actionId ?? "" });
    expect(undone.undone).toBe(1);
    expect(filesIn(target)).toEqual([
      "2026-01-02 Unknown sender document.jpg",
      "2026-01-02 Unknown sender document.pdf",
      "mine.txt",
    ]);
    // Nothing loose is left unrecorded: a second Tidy moves them again.
    expect(await h.client.call("documents.tidy")).toEqual({
      status: "done",
      moved: 2,
      logged: true,
    });
  });
});
