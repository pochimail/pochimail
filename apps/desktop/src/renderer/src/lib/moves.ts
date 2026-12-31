import type { OutputOf } from "#shared/ipc/contract.ts";
import { CLEANUP_TYPES, type CleanupType, SECTION_DECISION } from "./cleanup-types.ts";
import type { ScanFailure, ScanFailureReason } from "./scan-failure.ts";

type SectionTotals = OutputOf<"review.section">;
export type Sections = Readonly<Record<CleanupType, SectionTotals>>;
type DocumentKinds = OutputOf<"documents.kinds">["kinds"];
export type Act = (typeof SECTION_DECISION)[CleanupType];

export interface Move {
  readonly type: CleanupType;
  readonly act: Act;
  readonly senders: number;
  readonly unsubscribable: number;
  readonly emails: number;
  readonly sizeBytes: number | null;
}

interface YourCall {
  readonly type: CleanupType;
  readonly emails: number;
}

export interface Cleanup {
  readonly emails: number;
  readonly cleared: number;
  readonly moves: readonly Move[];
  readonly yourCalls: readonly YourCall[];
  readonly unsaved: number;
  readonly bar: readonly { readonly pattern: Act | "call" | "stays"; readonly emails: number }[];
}

const actOf = (type: CleanupType, unsubscribable: number): Act =>
  SECTION_DECISION[type] === "unsubscribe" && unsubscribable === 0
    ? "archive"
    : SECTION_DECISION[type];

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

const yourCallsOf = (sections: Sections): YourCall[] =>
  CLEANUP_TYPES.map((type) => ({ type, emails: sections[type].call.emails }))
    .filter((call) => call.emails > 0)
    .sort((a, b) => b.emails - a.emails);

export const moveOf = (type: CleanupType, section: SectionTotals): Move => {
  const { sure } = section;
  const act = actOf(type, sure.unsubscribable);
  return {
    type,
    act,
    senders: act === "archive" ? sure.archivableSenders : sure.senders,
    unsubscribable: sure.unsubscribable,
    emails: act === "trash" ? sure.emails : sure.archivableEmails,
    sizeBytes: act === "trash" ? sure.sizeBytes : sure.archivableBytes,
  };
};

export const movesOf = (sections: Sections): Move[] =>
  CLEANUP_TYPES.map((type) => moveOf(type, sections[type]))
    // A list can be left even when all its mail is archived already.
    .filter((move) => move.emails > 0 || (move.act === "unsubscribe" && move.unsubscribable > 0))
    .sort((a, b) => b.emails - a.emails);

export function cleanupOf(sections: Sections, documents: DocumentKinds): Cleanup {
  const moves = movesOf(sections);
  const emailsOf = (confidence: keyof SectionTotals) =>
    sum(CLEANUP_TYPES.map((type) => sections[type][confidence].emails));
  const movedBy = (act: Act) => sum(moves.filter((move) => move.act === act).map((m) => m.emails));
  const bar = [
    { pattern: "archive", emails: movedBy("archive") },
    { pattern: "unsubscribe", emails: movedBy("unsubscribe") },
    { pattern: "trash", emails: movedBy("trash") },
    { pattern: "call", emails: emailsOf("call") },
    { pattern: "stays", emails: emailsOf("kept") + emailsOf("protected") },
  ] as const;
  return {
    emails: sum(bar.map((part) => part.emails)),
    cleared: sum(moves.map((move) => move.emails)),
    moves,
    yourCalls: yourCallsOf(sections),
    unsaved: sum(documents.map((kind) => Math.max(0, kind.count - kind.saved))),
    bar: bar.filter((part) => part.emails > 0),
  };
}

interface ScanRead {
  readonly active: boolean;
  readonly paused: boolean;
  readonly processed: number;
  readonly total: number | null;
}

export type Reading =
  | { readonly state: "reading" | "paused"; readonly read: number; readonly toGo: number | null }
  | { readonly state: "stopped"; readonly reason: ScanFailureReason };

export function readingOf(
  scan: ScanRead,
  failure: ScanFailure | undefined,
  unread: boolean,
): Reading | null {
  if (!unread) return null;
  if (scan.active)
    return {
      state: scan.paused ? "paused" : "reading",
      read: scan.processed,
      toGo: scan.total === null ? null : Math.max(0, scan.total - scan.processed),
    };
  return failure === undefined ? null : { state: "stopped", reason: failure.reason };
}

export const holdsMoves = (
  reading: Reading | null,
): reading is Extract<Reading, { readonly read: number }> =>
  reading !== null && reading.state !== "stopped";
