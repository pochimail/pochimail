// Guards: Pochi telling the wrong number or the wrong reason, a "Save all" that counts saved documents or has nowhere to go, a month shown saved that is not, and a confirmation that mixes destinations.
import { describe, expect, it } from "vitest";
import {
  firstKind,
  type KindRow,
  type Kinds,
  monthsOf,
  pochiSays,
  saveGroups,
  sheetOf,
  shownKind,
  summaryOf,
} from "./documents-view.ts";

const kind = (
  name: KindRow["kind"],
  count: number,
  saved: number,
  folder?: string,
  own = false,
): KindRow => ({
  kind: name,
  count,
  saved,
  destination: folder === undefined ? null : { folder, own },
});

const library = (rows: KindRow[], over: Partial<Kinds> = {}): Kinds => ({
  kinds: (["invoice", "payslip", "id", "contract", "ticket", "other"] as const).map(
    (name) => rows.find((row) => row.kind === name) ?? kind(name, 0, 0),
  ),
  fallback: null,
  folders: { default: null, kinds: {} },
  unread: 0,
  unreachable: null,
  ...over,
});

describe("what Pochi says", () => {
  it("counts only what is not saved, and says when a folder is missing", () => {
    const found = library([kind("invoice", 128, 94, "/docs"), kind("id", 6, 6, "/docs")]);
    expect(summaryOf(found)).toEqual({ count: 134, unsaved: 34, unread: 0, needsFolder: false });
    expect(summaryOf(library([kind("invoice", 3, 1)])).needsFolder).toBe(true);
    expect(summaryOf(library([kind("invoice", 3, 3)])).needsFolder).toBe(false);
  });

  it("says the number and offers the one action that fits", () => {
    const ready = (found: Kinds) => pochiSays({ status: "ready", found });
    expect(ready(library([kind("invoice", 5, 2, "/docs")]))).toEqual({
      says: { kind: "unsaved", count: 3 },
      state: "docs",
      action: "save",
    });
    expect(ready(library([kind("invoice", 5, 2)]))).toMatchObject({
      says: { kind: "choose-folder", count: 3 },
      action: "choose-folder",
    });
    expect(ready(library([kind("invoice", 5, 5, "/docs")]))).toEqual({
      says: { kind: "all-saved", count: 5 },
      state: "sleepy",
      action: "none",
    });
  });

  // Guards: a 0 presented as news, or a mailbox still being read looking empty.
  it("never announces zero: it reads, or sleeps", () => {
    expect(pochiSays({ status: "ready", found: library([], { unread: 1200 }) })).toEqual({
      says: { kind: "reading", unread: 1200 },
      state: "thinking",
      action: "none",
    });
    expect(pochiSays({ status: "ready", found: library([]) })).toMatchObject({
      says: { kind: "empty" },
      state: "sleepy",
    });
  });

  // Guards: Save all offered while the mailbox or its documents are still being read, which would save some twice.
  it("offers no save until the read ends", () => {
    const found = library([kind("invoice", 5, 1, "/docs")]);
    const finding = { says: { kind: "finding", count: 5 }, state: "thinking", action: "none" };
    expect(pochiSays({ status: "ready", found, reading: true })).toEqual(finding);
    expect(pochiSays({ status: "ready", found: { ...found, unread: 40 } })).toEqual(finding);
  });

  it("tells loading, an error, and no account", () => {
    expect(pochiSays({ status: "loading" })).toMatchObject({ says: { kind: "loading" } });
    expect(pochiSays({ status: "error" })).toMatchObject({
      says: { kind: "error" },
      action: "retry",
    });
    expect(pochiSays({ status: "no-account" })).toMatchObject({ says: { kind: "no-account" } });
  });

  // Guards: a partial failure celebrated, or a missing folder answered with a retry that fails the same way.
  it("tells what a save did, and celebrates only when nothing failed", () => {
    const found = library([kind("invoice", 5, 5, "/docs")]);
    const after = (answer: Parameters<typeof pochiSays>[0]["answer"]) =>
      pochiSays({ status: "ready", found, answer });
    expect(after({ status: "done", saved: 4, alreadySaved: 1, failed: 0 })).toEqual({
      says: { kind: "saved", count: 5 },
      state: "celebrate",
      action: "none",
    });
    expect(after({ status: "done", saved: 3, alreadySaved: 0, failed: 2 })).toMatchObject({
      says: { kind: "saved-some", saved: 3, failed: 2 },
      state: "idle",
      action: "retry-save",
    });
    expect(after({ status: "no-folder" })).toMatchObject({ action: "choose-folder" });
    expect(after({ status: "failed" })).toMatchObject({
      says: { kind: "save-failed" },
      action: "retry-save",
    });
    expect(after({ status: "busy" })).toMatchObject({ says: { kind: "save-busy" } });
    expect(pochiSays({ status: "ready", found, folderFailed: true })).toMatchObject({
      says: { kind: "folder-failed" },
      action: "choose-folder",
    });
  });
});

describe("which kind is shown", () => {
  const rows = library([kind("payslip", 3, 3), kind("ticket", 2, 0)]).kinds;

  it("starts with what needs saving, then with what exists, and falls back from a kind with nothing", () => {
    expect(firstKind(rows)).toBe("ticket");
    expect(firstKind(library([kind("payslip", 3, 3)]).kinds)).toBe("payslip");
    expect(firstKind(library([]).kinds)).toBeUndefined();
    expect(shownKind(rows, "payslip")).toBe("payslip");
    expect(shownKind(rows, "invoice")).toBe("ticket");
    expect(shownKind(rows, undefined)).toBe("ticket");
  });
});

describe("what the page shows under the masthead", () => {
  // Guards: a first read shown as an empty library, a failed refresh hiding the library it already has, or a library before the counts.
  it("follows the counts: loading, reading, empty, then the library", () => {
    const ready = (found?: Kinds) => sheetOf({ status: "ready", found });
    expect(ready()).toBe("loading");
    expect(ready(library([], { unread: 40 }))).toBe("reading");
    expect(ready(library([]))).toBe("empty");
    expect(ready(library([kind("invoice", 1, 0)], { unread: 40 }))).toBe("library");
    expect(sheetOf({ status: "error", found: undefined })).toBe("error");
    expect(sheetOf({ status: "error", found: library([kind("invoice", 1, 0)]) })).toBe("library");
    expect(sheetOf({ status: "no-account", found: undefined })).toBe("no-account");
  });
});

describe("the months of an issuer", () => {
  it("marks a month saved only when all of it is, and counts each state", () => {
    const months = monthsOf([
      { count: 2, saved: 2 },
      { count: 2, saved: 1 },
      { count: 1, saved: 0 },
      { count: 0, saved: 0 },
      ...Array.from({ length: 8 }, () => ({ count: 0, saved: 0 })),
    ]);
    expect(months.slice(0, 4).map((each) => each.state)).toEqual([
      "saved",
      "missing",
      "missing",
      "none",
    ]);
    expect(months.map((each) => each.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(months.filter((each) => each.state === "saved")).toHaveLength(1);
    expect(months.filter((each) => each.state === "missing")).toHaveLength(2);
  });
});

describe("what Save all writes, by destination", () => {
  // Guards: two kinds in one folder shown as one, a saved kind listed, and a kind without a folder promised.
  it("groups the kinds that share the default folder, and gives a kind with its own folder its own group", () => {
    const groups = saveGroups(
      library([
        kind("invoice", 34, 0, "/finance", true),
        kind("id", 1, 0, "/docs"),
        kind("contract", 2, 0, "/docs"),
        kind("ticket", 9, 0, "/docs"),
        kind("payslip", 4, 4, "/finance", true),
        kind("other", 3, 0),
      ]).kinds,
    );
    expect(groups).toEqual([
      { kind: "invoice", folder: "/finance", counts: [{ kind: "invoice", unsaved: 34 }] },
      {
        kind: null,
        folder: "/docs",
        counts: [
          { kind: "id", unsaved: 1 },
          { kind: "contract", unsaved: 2 },
          { kind: "ticket", unsaved: 9 },
        ],
      },
    ]);
  });
});
