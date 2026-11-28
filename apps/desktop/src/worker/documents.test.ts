import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  closeHarnesses,
  eventually,
  type RuntimeHarness,
  startRuntimeHarness,
} from "../test-support/accounts-runtime-harness.ts";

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
const namesOf = (page: Awaited<ReturnType<typeof list>>) =>
  page.status === "ok" ? page.items.map((item) => item.name) : [];

describe("documents over the real worker", () => {
  // Guards: a list full of logos, signature images and tracking pixels, or one that hides the real files.
  it("lists the real documents and none of the logo, inline image or tracking pixel", async () => {
    const { h, accountId } = await scannedMailbox();
    const page = await list(h, [accountId]);
    expect(page.status).toBe("ok");
    expect(namesOf(page)).toEqual([`${NAME_MARKER}.pdf`, "scan.jpg"]);
    if (page.status === "ok") expect(page.folder).toBeNull();
  });

  // Guards: a save that goes elsewhere, a duplicate on disk, or a second answer that does not say already saved.
  it("saves into the chosen folder, once for the same file from two messages, and marks it saved", async () => {
    const { h, gmail, accountId } = await scannedMailbox();
    const target = folder();
    h.pickFolder(target);
    expect(await h.client.call("documents.chooseFolder")).toEqual({ folder: target });
    const first = await list(h, [accountId]);
    expect(first.status === "ok" && first.folder).toBe(target);
    const [pdfItem, photoItem] = first.status === "ok" ? first.items : [];
    expect(
      await h.client.call("documents.save", {
        items: [{ accountId, id: pdfItem?.id ?? "" }],
      }),
    ).toEqual({ status: "done", saved: 1, alreadySaved: 0, failed: 0 });
    expect(readdirSync(target)).toEqual([`${NAME_MARKER}.pdf`]);
    expect(readFileSync(join(target, `${NAME_MARKER}.pdf`))).toEqual(Buffer.from(pdf(1)));

    // The same bytes arrive in another message: written once, and the second answer says so.
    gmail.add(message("m2", 3, ADDRESS));
    gmail.attach("m2", { name: "copy.pdf", mimeType: "application/pdf", bytes: pdf(1) });
    await h.client.call("scan.start", { accountId });
    await h.idle();
    const second = await list(h, [accountId]);
    const copy =
      second.status === "ok" ? second.items.find((i) => i.name === "copy.pdf") : undefined;
    expect(copy?.saved).toBe(false);
    expect(
      await h.client.call("documents.save", {
        items: [
          { accountId, id: copy?.id ?? "" },
          { accountId, id: photoItem?.id ?? "" },
        ],
      }),
    ).toEqual({ status: "done", saved: 1, alreadySaved: 1, failed: 0 });
    expect(readdirSync(target).sort()).toEqual([`${NAME_MARKER}.pdf`, "scan.jpg"]);
    const after = await list(h, [accountId]);
    expect(after.status === "ok" && after.items.every((item) => item.saved)).toBe(true);
  });

  // Guards: a document marked saved when the file could not be written.
  it("reports a failed write and marks nothing saved", async () => {
    const { h, accountId } = await scannedMailbox();
    h.pickFolder(join(folder(), "does-not-exist"));
    await h.client.call("documents.chooseFolder");
    const page = await list(h, [accountId]);
    const id = page.status === "ok" ? (page.items[0]?.id ?? "") : "";
    expect(await h.client.call("documents.save", { items: [{ accountId, id }] })).toEqual({
      status: "done",
      saved: 0,
      alreadySaved: 0,
      failed: 1,
    });
    const again = await list(h, [accountId]);
    expect(again.status === "ok" && again.items.some((item) => item.saved)).toBe(false);
  });

  // Guards: saving with no folder choosing one silently, or a cancelled dialog being stored as a folder.
  it("asks for a folder first, and a cancelled dialog keeps none", async () => {
    const { h, accountId } = await scannedMailbox();
    h.pickFolder(null);
    expect(await h.client.call("documents.chooseFolder")).toEqual({ folder: null });
    const page = await list(h, [accountId]);
    const id = page.status === "ok" ? (page.items[0]?.id ?? "") : "";
    expect(await h.client.call("documents.save", { items: [{ accountId, id }] })).toEqual({
      status: "no-folder",
    });
  });

  // Guards: an empty list standing in for "cannot reach Gmail".
  it("answers offline, not an empty list, when Gmail cannot be reached", async () => {
    const { h, accountId } = await scannedMailbox();
    h.setGmailOffline(true);
    expect(await list(h, [accountId])).toEqual({ status: "offline" });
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
    expect(namesOf(await list(h, [otherId]))).toEqual(["other.pdf"]);
    expect(namesOf(await list(h, [accountId, otherId]))).toContain("other.pdf");
    expect(namesOf(await list(h, ["not-an-account"]))).toEqual([]);
  });

  // Guards: an attachment name or byte in the database, and saved files touched when an account is removed.
  it("keeps no name or byte in the database, and removing the account leaves the saved files", async () => {
    const { h, accountId } = await scannedMailbox();
    const target = folder();
    h.pickFolder(target);
    await h.client.call("documents.chooseFolder");
    const page = await list(h, [accountId]);
    const id = page.status === "ok" ? (page.items[0]?.id ?? "") : "";
    await h.client.call("documents.save", { items: [{ accountId, id }] });
    const tables = h.sql("SELECT name FROM sqlite_master WHERE type = 'table'") as {
      name: string;
    }[];
    const dump = JSON.stringify(tables.map(({ name }) => h.sql(`SELECT * FROM "${name}"`)));
    expect(dump).not.toContain(NAME_MARKER);
    expect(h.sql("SELECT sha256 FROM saved_document")).toHaveLength(1);

    await h.client.call("accounts.remove", { accountId });
    expect(h.sql("SELECT * FROM saved_document")).toEqual([]);
    expect(existsSync(join(target, `${NAME_MARKER}.pdf`))).toBe(true);
  });
});
