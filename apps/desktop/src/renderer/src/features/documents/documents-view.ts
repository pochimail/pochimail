import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import type { PochiState } from "@pochimail/ui/components/pochi-presence";

type Pose = Exclude<PochiState, "lookToward">;

import type { OutputOf } from "#shared/ipc/contract.ts";

export type Kinds = OutputOf<"documents.kinds">;
export type KindRow = Kinds["kinds"][number];
export type IssuerRow = OutputOf<"documents.issuers">["issuers"][number];
export type SaveAnswer =
  | {
      readonly status: "done";
      readonly saved: number;
      readonly alreadySaved: number;
      readonly failed: number;
    }
  | { readonly status: "no-folder" }
  | { readonly status: "failed" }
  | { readonly status: "busy" };

const unsavedIn = (kind: Pick<KindRow, "count" | "saved">) => kind.count - kind.saved;

export function summaryOf(found: Kinds) {
  const unsaved = found.kinds.reduce((total, kind) => total + unsavedIn(kind), 0);
  return {
    count: found.kinds.reduce((total, kind) => total + kind.count, 0),
    unsaved,
    unread: found.unread,
    needsFolder: found.kinds.some((kind) => unsavedIn(kind) > 0 && kind.destination === null),
  };
}

export type Says =
  | { readonly kind: "loading" }
  | { readonly kind: "error" }
  | { readonly kind: "no-account" }
  | { readonly kind: "empty" }
  | { readonly kind: "reading"; readonly unread: number }
  | { readonly kind: "finding"; readonly count: number }
  | { readonly kind: "unsaved" | "choose-folder" | "all-saved"; readonly count: number }
  | { readonly kind: "small-pictures"; readonly count: number; readonly small: number }
  | { readonly kind: "saved"; readonly count: number }
  | { readonly kind: "saved-some"; readonly saved: number; readonly failed: number }
  | {
      readonly kind: "no-folder" | "save-failed" | "save-busy" | "folder-failed" | "folder-gone";
    };

export type Action =
  | "save"
  | "choose-folder"
  | "choose-again"
  | "hide"
  | "retry"
  | "retry-save"
  | "none";

export interface Pochi {
  readonly says: Says;
  readonly state: Pose;
  readonly action: Action;
}

const pochi = (says: Says, state: Pose, action: Action = "none"): Pochi => ({
  says,
  state,
  action,
});

function afterSave(answer: SaveAnswer): Pochi {
  if (answer.status === "no-folder") return pochi({ kind: "no-folder" }, "idle", "choose-folder");
  if (answer.status === "failed") return pochi({ kind: "save-failed" }, "idle", "retry-save");
  if (answer.status === "busy") return pochi({ kind: "save-busy" }, "thinking");
  const saved = answer.saved + answer.alreadySaved;
  if (answer.failed > 0)
    return pochi({ kind: "saved-some", saved, failed: answer.failed }, "idle", "retry-save");
  return pochi({ kind: "saved", count: saved }, "celebrate");
}

export function pochiSays(input: {
  readonly status: "loading" | "error" | "no-account" | "ready";
  readonly found?: Kinds | undefined;
  readonly answer?: SaveAnswer | undefined;
  readonly folderFailed?: boolean;
  readonly reading?: boolean;
  readonly shown?: DocumentKind | undefined;
  readonly smallPictures?: number | undefined;
}): Pochi {
  if (input.status === "error") return pochi({ kind: "error" }, "idle", "retry");
  if (input.status === "no-account") return pochi({ kind: "no-account" }, "sleepy");
  if (input.found === undefined) return pochi({ kind: "loading" }, "thinking");
  if (input.folderFailed === true) return pochi({ kind: "folder-failed" }, "idle", "choose-folder");
  if (input.found.unreachable !== null)
    return pochi({ kind: "folder-gone" }, "signedOut", "choose-again");
  if (input.answer !== undefined) return afterSave(input.answer);
  const { count, unread } = summaryOf(input.found);
  if (count === 0 && unread > 0) return pochi({ kind: "reading", unread }, "thinking");
  if (count === 0) return pochi({ kind: "empty" }, "sleepy");
  if (unread > 0 || input.reading === true) return pochi({ kind: "finding", count }, "thinking");
  return libraryPochi(input.found, input.shown === "other" ? (input.smallPictures ?? 0) : 0);
}

function libraryPochi(found: Kinds, small: number): Pochi {
  const { count, unsaved, needsFolder } = summaryOf(found);
  if (small > 0) {
    const other = found.kinds.find((kind) => kind.kind === "other")?.count ?? small;
    return pochi({ kind: "small-pictures", count: other, small }, "idle", "hide");
  }
  if (unsaved === 0) return pochi({ kind: "all-saved", count }, "sleepy");
  return needsFolder
    ? pochi({ kind: "choose-folder", count: unsaved }, "idle", "choose-folder")
    : pochi({ kind: "unsaved", count: unsaved }, "docs", "save");
}

export function savedIn(kinds: readonly KindRow[], folder: string): number {
  return kinds
    .filter((row) => row.destination?.folder === folder)
    .reduce((total, row) => total + row.saved, 0);
}

export type Sheet = "loading" | "error" | "no-account" | "reading" | "empty" | "library";

export function sheetOf(input: {
  readonly status: ReturnType<typeof loadStatus>;
  readonly found: Kinds | undefined;
}): Sheet {
  if (input.status === "no-account") return "no-account";
  if (input.found === undefined) return input.status === "error" ? "error" : "loading";
  const { count, unread } = summaryOf(input.found);
  if (count > 0) return "library";
  return unread > 0 ? "reading" : "empty";
}

export function showsMeanwhile(input: {
  readonly sheet: Sheet;
  readonly found: Kinds | undefined;
  readonly scanning: boolean;
}): boolean {
  return input.sheet === "library" && (input.scanning || (input.found?.unread ?? 0) > 0);
}

export function firstKind(kinds: readonly KindRow[]): DocumentKind | undefined {
  return (
    kinds.find((kind) => unsavedIn(kind) > 0)?.kind ?? kinds.find((kind) => kind.count > 0)?.kind
  );
}

export function shownKind(kinds: readonly KindRow[], asked: DocumentKind | undefined) {
  return kinds.some((kind) => kind.kind === asked && kind.count > 0) ? asked : firstKind(kinds);
}

type MonthState = "saved" | "missing" | "none";

export interface Month {
  readonly month: number;
  readonly state: MonthState;
  readonly count: number;
  readonly saved: number;
}

export function monthsOf(months: IssuerRow["months"]): Month[] {
  const stateOf = (each: IssuerRow["months"][number]): MonthState => {
    if (each.count === 0) return "none";
    return each.saved === each.count ? "saved" : "missing";
  };
  return months.map((each, at) => ({ ...each, month: at + 1, state: stateOf(each) }));
}

export function loadStatus(input: { readonly noAccount: boolean; readonly failed: boolean }) {
  if (input.noAccount) return "no-account";
  return input.failed ? "error" : "ready";
}

export interface SaveGroup {
  readonly kind: DocumentKind | null;
  readonly folder: string;
  readonly counts: readonly { readonly kind: DocumentKind; readonly unsaved: number }[];
}

export function saveGroups(kinds: readonly KindRow[]): SaveGroup[] {
  const groups: SaveGroup[] = [];
  for (const row of kinds) {
    const unsaved = unsavedIn(row);
    if (unsaved === 0 || row.destination === null) continue;
    const entry = { kind: row.kind, unsaved };
    if (row.destination.own) {
      groups.push({ kind: row.kind, folder: row.destination.folder, counts: [entry] });
      continue;
    }
    const shared = groups.find((group) => group.kind === null);
    if (shared === undefined)
      groups.push({ kind: null, folder: row.destination.folder, counts: [entry] });
    else groups.splice(groups.indexOf(shared), 1, { ...shared, counts: [...shared.counts, entry] });
  }
  return groups;
}
