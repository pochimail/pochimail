import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import type { PochiState } from "@pochimail/ui/components/pochi-presence";

/** The poses Pochi takes on this screen: he never leans toward a row here. */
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

/** How many documents there are, how many are not saved, and whether one of those has nowhere to go. */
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
  | { readonly kind: "unsaved" | "choose-folder" | "all-saved"; readonly count: number }
  | { readonly kind: "saved"; readonly count: number }
  | { readonly kind: "saved-some"; readonly saved: number; readonly failed: number }
  | { readonly kind: "no-folder" | "save-failed" | "save-busy" | "folder-failed" };

/** `retry` reads the counts again; `retry-save` runs the save that failed again. */
export type Action = "save" | "choose-folder" | "retry" | "retry-save" | "none";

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

/** What Pochi tells about the answer to a save. */
function afterSave(answer: SaveAnswer): Pochi {
  if (answer.status === "no-folder") return pochi({ kind: "no-folder" }, "idle", "choose-folder");
  if (answer.status === "failed") return pochi({ kind: "save-failed" }, "idle", "retry-save");
  if (answer.status === "busy") return pochi({ kind: "save-busy" }, "thinking");
  const saved = answer.saved + answer.alreadySaved;
  if (answer.failed > 0)
    return pochi({ kind: "saved-some", saved, failed: answer.failed }, "idle", "retry-save");
  return pochi({ kind: "saved", count: saved }, "celebrate");
}

/**
 * The one sentence of the screen, its pose and its one action: a number and the reason for it. A save just made
 * comes first; then what the person has: documents to save, all saved, emails still being read, or nothing yet.
 */
export function pochiSays(input: {
  readonly status: "loading" | "error" | "no-account" | "ready";
  readonly found?: Kinds | undefined;
  readonly answer?: SaveAnswer | undefined;
  /** The folder dialog's choice could not be kept. */
  readonly folderFailed?: boolean;
}): Pochi {
  if (input.status === "error") return pochi({ kind: "error" }, "idle", "retry");
  if (input.status === "no-account") return pochi({ kind: "no-account" }, "sleepy");
  if (input.found === undefined) return pochi({ kind: "loading" }, "thinking");
  if (input.folderFailed === true) return pochi({ kind: "folder-failed" }, "idle", "choose-folder");
  if (input.answer !== undefined) return afterSave(input.answer);
  const { count, unsaved, unread, needsFolder } = summaryOf(input.found);
  if (count === 0 && unread > 0) return pochi({ kind: "reading", unread }, "thinking");
  if (count === 0) return pochi({ kind: "empty" }, "sleepy");
  if (unsaved === 0) return pochi({ kind: "all-saved", count }, "sleepy");
  return needsFolder
    ? pochi({ kind: "choose-folder", count: unsaved }, "idle", "choose-folder")
    : pochi({ kind: "unsaved", count: unsaved }, "idle", "save");
}

/** The kind to show first: the first with something to save, else the first with documents. */
export function firstKind(kinds: readonly KindRow[]): DocumentKind | undefined {
  return (kinds.find((kind) => unsavedIn(kind) > 0) ?? kinds.find((kind) => kind.count > 0))?.kind;
}

/** A kind to show when the asked one is missing or has no document. */
export function shownKind(kinds: readonly KindRow[], asked: DocumentKind | undefined) {
  return kinds.some((kind) => kind.kind === asked && kind.count > 0) ? asked : firstKind(kinds);
}

export type MonthState = "saved" | "missing" | "none";

export interface Month {
  /** 1 for January to 12 for December. */
  readonly month: number;
  readonly state: MonthState;
}

/** Saved when all of a month's documents are saved, only in Gmail when one is not, none when the month is empty. */
export function monthsOf(months: IssuerRow["months"]): Month[] {
  const stateOf = (each: IssuerRow["months"][number]): MonthState => {
    if (each.count === 0) return "none";
    return each.saved === each.count ? "saved" : "missing";
  };
  return months.map((each, at) => ({ month: at + 1, state: stateOf(each) }));
}

/** What the screen is waiting on or showing, before the data says more. */
export function loadStatus(input: { readonly noAccount: boolean; readonly failed: boolean }) {
  if (input.noAccount) return "no-account";
  return input.failed ? "error" : "ready";
}

export const countMonths = (months: readonly Month[], state: MonthState) =>
  months.filter((each) => each.state === state).length;

export interface SaveGroup {
  /** The folder's own kind, or null for the default folder shared by the kinds that have none. */
  readonly kind: DocumentKind | null;
  readonly folder: string;
  readonly counts: readonly { readonly kind: DocumentKind; readonly unsaved: number }[];
}

/** What "Save all" will write, by destination: a group for each kind with its own folder, one for the default folder. */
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
