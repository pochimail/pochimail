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
const PDF_PATH = "PDFs/Unknown sender/2026/2026-01-02 Unknown sender document.pdf";
const IMAGE_PATH = "Images/Unknown sender/2026/2026-01-02 Unknown sender image.jpg";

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
  gmail.attach("m1", { name: "scan.jpg", mimeType: "image/jpeg", bytes: new Uint8Array(50_000) });
  const accountId = await h.connect(address);
  await eventually(() =>
    expect(h.events).toContainEqual(expect.objectContaining({ type: "ScanCompleted", accountId })),
  );
  return { h, gmail, accountId };
};

const list = (h: RuntimeHarness, accountIds: string[]) =>
  h.client.call("documents.list", { accountIds });
const sendersOf = (page: Awaited<ReturnType<typeof list>>) =>
  page.status === "ok" ? page.items : [];
const firstSender = (page: Awaited<ReturnType<typeof list>>, accountId: string) => ({
  accountId,
  senderKey: sendersOf(page)[0]?.senderKey ?? "",
});

describe("documents over the real worker", () => {
  // Guards: a list of files instead of senders, one that names a file, or one that counts the logo and the pixel.
  it("lists the sender once, with its email count, and no file name", async () => {
    const { h, accountId } = await scannedMailbox();
    const page = await list(h, [accountId]);
    expect(sendersOf(page)).toEqual([
      expect.objectContaining({ accountId, messageId: "m1", emails: 1, saved: false }),
    ]);
    expect(JSON.stringify(page)).not.toContain(NAME_MARKER);
    if (page.status === "ok") expect(page.folder).toBeNull();
  });

  // Guards: a save that goes elsewhere, a duplicate on disk, logos saved as documents, or no "already saved" answer.
  it("saves a sender's real documents into the chosen folder, once for the same file, and marks it saved", async () => {
    const { h, gmail, accountId } = await scannedMailbox();
    const target = folder();
    h.pickFolder(target);
    expect(await h.client.call("documents.chooseFolder")).toEqual({ folder: target });
    const first = await list(h, [accountId]);
    expect(first.status === "ok" && first.folder).toBe(target);
    expect(
      await h.client.call("documents.save", { senders: [firstSender(first, accountId)] }),
    ).toEqual({ status: "done", saved: 2, alreadySaved: 0, failed: 0 });
    expect(filesIn(target)).toEqual([IMAGE_PATH, PDF_PATH]);
    expect(readFileSync(join(target, PDF_PATH))).toEqual(Buffer.from(pdf(1)));
    expect(sendersOf(await list(h, [accountId])).every((s) => s.saved)).toBe(true);

    // The same bytes arrive in another message: written once, and the answer says so.
    gmail.add(message("m2", 3, ADDRESS));
    gmail.attach("m2", { name: "copy.pdf", mimeType: "application/pdf", bytes: pdf(1) });
    await h.client.call("scan.start", { accountId });
    await h.idle();
    const second = await list(h, [accountId]);
    expect(sendersOf(second)).toEqual([expect.objectContaining({ emails: 2, saved: false })]);
    const again = await h.client.call("documents.save", {
      senders: [firstSender(second, accountId)],
    });
    expect(again).toEqual(expect.objectContaining({ status: "done", saved: 0, failed: 0 }));
    expect(filesIn(target)).toEqual([IMAGE_PATH, PDF_PATH]);
  });

  // Guards: a document marked saved when the file could not be written.
  it("reports a failed write and marks nothing saved", async () => {
    const { h, accountId } = await scannedMailbox();
    h.pickFolder(join(folder(), "does-not-exist"));
    await h.client.call("documents.chooseFolder");
    const page = await list(h, [accountId]);
    expect(
      await h.client.call("documents.save", { senders: [firstSender(page, accountId)] }),
    ).toEqual({ status: "done", saved: 0, alreadySaved: 0, failed: 2 });
    expect(sendersOf(await list(h, [accountId])).some((s) => s.saved)).toBe(false);
  });

  // Guards: saving with no folder choosing one silently, or a cancelled dialog being stored as a folder.
  it("asks for a folder first, and a cancelled dialog keeps none", async () => {
    const { h, accountId } = await scannedMailbox();
    h.pickFolder(null);
    expect(await h.client.call("documents.chooseFolder")).toEqual({ folder: null });
    const page = await list(h, [accountId]);
    expect(
      await h.client.call("documents.save", { senders: [firstSender(page, accountId)] }),
    ).toEqual({ status: "no-folder" });
  });

  // Guards: the list waiting on the provider (it once ended in "could not load"): it is read from the store alone.
  it("lists while Gmail cannot be reached", async () => {
    const { h, accountId } = await scannedMailbox();
    h.setGmailOffline(true);
    expect(sendersOf(await list(h, [accountId]))).toHaveLength(1);
  });

  // Guards: a stale account id, or another account's documents leaking into the list.
  it("lists only the accounts asked for", async () => {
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
    expect(sendersOf(await list(h, [otherId])).map((s) => s.messageId)).toEqual(["o1"]);
    expect(sendersOf(await list(h, [accountId, otherId]))).toHaveLength(2);
    expect(sendersOf(await list(h, ["not-an-account"]))).toEqual([]);
  });

  // Guards: an attachment name or byte in the database, and saved files touched when an account is removed.
  it("keeps no name or byte in the database, and removing the account leaves the saved files", async () => {
    const { h, accountId } = await scannedMailbox();
    const target = folder();
    h.pickFolder(target);
    await h.client.call("documents.chooseFolder");
    const page = await list(h, [accountId]);
    await h.client.call("documents.save", { senders: [firstSender(page, accountId)] });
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
  const indexAll = async (h: RuntimeHarness, accountId: string) => {
    for (let more = true; more; )
      more = (await h.client.call("documents.index", { accountId })).more;
  };

  // Guards: a backfill that stores a name, or a list that cannot group by kind or show the live name.
  it("indexes the mail already stored, keeps no name, and lists and groups by kind", async () => {
    const { h, accountId } = await scannedMailbox();
    await indexAll(h, accountId);
    const dump = JSON.stringify(h.sql("SELECT * FROM attachment"));
    expect(dump).not.toContain(NAME_MARKER);
    expect(h.sql("SELECT * FROM attachment")).toHaveLength(2);
    const groups = await h.client.call("documents.groups", { accountIds: [accountId], by: "kind" });
    expect(groups.groups.map((g) => [g.key, g.count]).sort()).toEqual([
      ["image", 1],
      ["pdf", 1],
    ]);
    const files = await h.client.call("documents.files", { accountIds: [accountId] });
    expect(files.files.map((f) => [f.kind, f.name])).toEqual(
      expect.arrayContaining([
        ["pdf", `${NAME_MARKER}.pdf`],
        ["image", "scan.jpg"],
      ]),
    );
    h.setGmailOffline(true);
    const offline = await h.client.call("documents.files", {
      accountIds: [accountId],
      kind: "pdf",
    });
    expect(offline.files.map((f) => f.name)).toEqual([null]);
  });

  // Guards: Tidy moving a file Pochimail did not save, a missing Activity entry, or an Undo that loses files.
  it("tidies loose saved files, lists it in Activity, and Undo puts them back", async () => {
    const { h, accountId } = await scannedMailbox();
    const target = folder();
    h.pickFolder(target);
    await h.client.call("documents.chooseFolder");
    await h.client.call("documents.save", {
      senders: [firstSender(await list(h, [accountId]), accountId)],
    });
    // As an older build saved them: loose in the folder, under the attachment's own name.
    h.sql("UPDATE saved_document SET path = NULL");
    renameSync(join(target, PDF_PATH), join(target, "old name.pdf"));
    renameSync(join(target, IMAGE_PATH), join(target, "old scan.jpg"));
    rmSync(join(target, "PDFs"), { recursive: true });
    rmSync(join(target, "Images"), { recursive: true });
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
      "2026-01-02 Unknown sender document.pdf",
      "2026-01-02 Unknown sender image.jpg",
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
