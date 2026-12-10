import type { AccountId, MessageId, WorkspaceId } from "@pochimail/kernel/ids";
import { unwrap } from "@pochimail/kernel/result";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { expect } from "vitest";
import type { AttachmentRecord } from "../model/attachment-record.ts";
import type { DocumentKind } from "../model/document-kind.ts";
import type { AttachmentCatalog } from "../ports/attachment-catalog.ts";

/** A catalog, and the two things it learns elsewhere: the messages the scan found, and what was saved. */
export interface CatalogSetup {
  readonly catalog: AttachmentCatalog;
  readonly ws: WorkspaceId;
  readonly account: AccountId;
  /** A message with a document, received at `receivedAt` from `domain` (null: not known yet), not read yet. */
  addMessage(message: {
    readonly messageId: string;
    readonly receivedAt: string;
    readonly domain: string | null;
  }): Promise<void>;
  markSaved(messageId: string, partId: string): Promise<void>;
}

const record = (
  account: AccountId,
  messageId: string,
  documentKind: DocumentKind,
  partId = "1",
  base: "pdf" | "image" = "pdf",
): AttachmentRecord => ({
  accountId: account,
  messageId: messageId as MessageId,
  partId,
  kind: base,
  documentKind,
  mimeType: base === "pdf" ? "application/pdf" : "image/png",
  sizeBytes: 100,
  extension: base === "pdf" ? "pdf" : "png",
});

const day = (month: number, date = 10) =>
  `2026-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}T10:00:00.000Z`;

/** Three invoices from one company (two in March, one saved: a scan), one from nobody known in 2025, one payslip. */
async function seeded(s: CatalogSetup) {
  const { ws, account } = s;
  const messages = [
    { messageId: "m1", receivedAt: day(3, 1), domain: "harbor.example", kind: "invoice" },
    { messageId: "m2", receivedAt: day(3, 20), domain: "harbor.example", kind: "invoice" },
    { messageId: "m3", receivedAt: day(11), domain: "harbor.example", kind: "invoice" },
    { messageId: "m4", receivedAt: "2025-12-05T10:00:00.000Z", domain: null, kind: "invoice" },
    { messageId: "m5", receivedAt: day(2), domain: "work.example", kind: "payslip" },
  ] as const;
  for (const { kind: _kind, ...message } of messages) await s.addMessage(message);
  unwrap(
    await s.catalog.record(
      ws,
      account,
      messages.map((m) => m.messageId as MessageId),
      messages.map((m) =>
        record(account, m.messageId, m.kind, "1", m.messageId === "m1" ? "image" : "pdf"),
      ),
    ),
  );
  await s.markSaved("m1", "1");
}

const page = { offset: 0, limit: 50 };

export const attachmentCatalogChecks: readonly Check<CatalogSetup>[] = [
  check("kinds count documents and saved ones per kind (guards wrong card numbers)", async (s) => {
    const { ws, account } = s;
    await seeded(s);
    const kinds = unwrap(await s.catalog.kinds(ws, [account]));
    expect([...kinds].sort((a, b) => a.kind.localeCompare(b.kind))).toEqual([
      { kind: "invoice", count: 4, saved: 1 },
      { kind: "payslip", count: 1, saved: 0 },
    ]);
    expect(unwrap(await s.catalog.kinds(ws, []))).toEqual([]);
  }),
  check("years list the years of one kind, newest first (guards a wrong year strip)", async (s) => {
    const { ws, account } = s;
    await seeded(s);
    expect(unwrap(await s.catalog.years(ws, [account], "invoice"))).toEqual([
      { year: "2026", count: 3 },
      { year: "2025", count: 1 },
    ]);
    expect(unwrap(await s.catalog.years(ws, [account], "contract"))).toEqual([]);
  }),
  check(
    "an issuer's months count its documents and saved ones, with the newest to read a name from and a saved picture to show (guards a wrong month strip, or a PDF offered to draw)",
    async (s) => {
      const { ws, account } = s;
      await seeded(s);
      await s.markSaved("m3", "1");
      const issuers = unwrap(
        await s.catalog.issuers(ws, { accountIds: [account], kind: "invoice", year: "2026" }, page),
      );
      expect(issuers.map((i) => [i.domain, i.count, i.saved])).toEqual([["harbor.example", 3, 2]]);
      const [harbor] = issuers;
      expect(harbor?.months.map((m) => m.count)).toEqual([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1, 0]);
      expect(harbor?.months[2]).toEqual({ count: 2, saved: 1 });
      expect(harbor?.bytes).toBe(300);
      expect(harbor?.newest).toEqual({ accountId: account, messageId: "m3" });
      expect(harbor?.preview).toEqual({ accountId: account, id: "m1/1" });
      const older = unwrap(
        await s.catalog.issuers(ws, { accountIds: [account], kind: "invoice", year: "2025" }, page),
      );
      expect(older.map((i) => [i.domain, i.count])).toEqual([["", 1]]);
      expect(older[0]?.preview).toBeNull();
    },
  ),
  check("issuers come newest first and page (guards a skipped or repeated issuer)", async (s) => {
    const { ws, account } = s;
    await seeded(s);
    await s.addMessage({ messageId: "m6", receivedAt: day(12), domain: "atlas.example" });
    unwrap(
      await s.catalog.record(ws, account, ["m6" as MessageId], [record(account, "m6", "invoice")]),
    );
    const query = { accountIds: [account], kind: "invoice", year: "2026" } as const;
    expect(unwrap(await s.catalog.issuers(ws, query, page)).map((i) => i.domain)).toEqual([
      "atlas.example",
      "harbor.example",
    ]);
    expect(
      unwrap(await s.catalog.issuers(ws, query, { offset: 1, limit: 1 })).map((i) => i.domain),
    ).toEqual(["harbor.example"]);
  }),
  check(
    "files filter by kind, issuer, date and saved state (guards saving something that is saved or of another kind)",
    async (s) => {
      const { ws, account } = s;
      await seeded(s);
      const ids = async (filter: Parameters<AttachmentCatalog["files"]>[1]) =>
        unwrap(await s.catalog.files(ws, filter, page)).map((f) => f.messageId);
      expect(
        await ids({ accountIds: [account], unsaved: true, documentKinds: ["invoice"] }),
      ).toEqual(["m3", "m2", "m4"]);
      expect(await ids({ accountIds: [account], domain: "", documentKinds: ["invoice"] })).toEqual([
        "m4",
      ]);
      expect(await ids({ accountIds: [account], datePrefix: "2026-03", unsaved: true })).toEqual([
        "m2",
      ]);
      expect(await ids({ accountIds: [account], documentKinds: ["payslip"] })).toEqual(["m5"]);
    },
  ),
  check(
    "files after a cursor start past it, ties broken by message (guards a save that tries the same documents again)",
    async (s) => {
      const { ws, account } = s;
      await seeded(s);
      await s.addMessage({ messageId: "m0", receivedAt: day(11), domain: "harbor.example" });
      unwrap(
        await s.catalog.record(
          ws,
          account,
          ["m0" as MessageId],
          [record(account, "m0", "invoice")],
        ),
      );
      const all = unwrap(await s.catalog.files(ws, { accountIds: [account], unsaved: true }, page));
      expect(all.map((f) => f.messageId)).toEqual(["m0", "m3", "m2", "m5", "m4"]);
      const [, second] = all;
      if (second === undefined) throw new Error("seeded files missing");
      const after = unwrap(
        await s.catalog.files(
          ws,
          { accountIds: [account], unsaved: true },
          { ...page, after: second },
        ),
      );
      expect(after.map((f) => f.messageId)).toEqual(["m2", "m5", "m4"]);
    },
  ),
  check(
    "unread messages are counted until they are recorded (guards a screen that never finishes reading)",
    async (s) => {
      const { ws, account } = s;
      await s.addMessage({ messageId: "m1", receivedAt: day(3), domain: null });
      await s.addMessage({ messageId: "m2", receivedAt: day(4), domain: null });
      expect(unwrap(await s.catalog.unreadCount(ws, [account]))).toBe(2);
      unwrap(
        await s.catalog.record(ws, account, ["m1" as MessageId], [record(account, "m1", "other")]),
      );
      expect(unwrap(await s.catalog.unreadCount(ws, [account]))).toBe(1);
      expect(unwrap(await s.catalog.unreadCount(ws, []))).toBe(0);
    },
  ),
  check(
    "Other counts by type, a hide leaves every read, and showing again restores exactly that hide (guards Save all or the counts still holding hidden pictures)",
    async (s) => {
      const { ws, account } = s;
      const file = (messageId: string, kind: AttachmentRecord["kind"], sizeBytes: number) => ({
        ...record(account, messageId, "other"),
        kind,
        sizeBytes,
      });
      const files = [
        file("logo", "image", 4_000),
        file("photo", "image", 900_000),
        file("scan", "pdf", 70_000),
        file("sheet", "spreadsheet", 9_000),
      ];
      for (const { messageId } of files)
        await s.addMessage({ messageId, receivedAt: day(5), domain: "shop.example" });
      const ids = files.map((f) => f.messageId);
      unwrap(await s.catalog.record(ws, account, ids, files));
      const types = async () => unwrap(await s.catalog.otherTypes(ws, [account], 50_000));
      expect((await types()).counts).toEqual({
        "small-picture": 1,
        pdf: 1,
        image: 1,
        spreadsheet: 1,
        archive: 0,
        other: 0,
      });

      expect(unwrap(await s.catalog.hideSmallPictures(ws, [account], 50_000, "2026-12-01"))).toBe(
        1,
      );
      expect((await types()).counts["small-picture"]).toBe(0);
      const listed = unwrap(await s.catalog.files(ws, { accountIds: [account] }, page));
      expect(listed.map((f) => f.messageId)).not.toContain("logo");
      expect(unwrap(await s.catalog.kinds(ws, [account]))).toEqual([
        { kind: "other", count: 3, saved: 0 },
      ]);
      unwrap(
        await s.catalog.record(ws, account, ["logo" as MessageId], [file("logo", "image", 4_000)]),
      );
      expect((await types()).hidden).toBe(1);

      await s.addMessage({ messageId: "icon", receivedAt: day(6), domain: "shop.example" });
      unwrap(
        await s.catalog.record(ws, account, ["icon" as MessageId], [file("icon", "image", 2_000)]),
      );
      unwrap(await s.catalog.hideSmallPictures(ws, [account], 50_000, "2026-12-02"));
      expect(await types()).toMatchObject({ hidden: 2, lastHide: { at: "2026-12-02", count: 1 } });

      expect(unwrap(await s.catalog.showHidden(ws, [account], "2026-12-02"))).toBe(1);
      expect(await types()).toMatchObject({ hidden: 1, lastHide: { at: "2026-12-01", count: 1 } });
      expect((await types()).counts["small-picture"]).toBe(1);
    },
  ),
];

/** Contract for any `AttachmentCatalog`'s reads of kinds, years, issuers, files and unread messages. `make` returns a fresh, empty one. */
export function attachmentCatalogContract(make: () => CatalogSetup | Promise<CatalogSetup>): void {
  registerContract("AttachmentCatalog contract", attachmentCatalogChecks, make);
}
