import type { OutputOf } from "#shared/ipc/contract.ts";
import { CLEANUP_TYPES, type CleanupType, SECTION_DECISION } from "./cleanup-types.ts";
import type { ScanFailure, ScanFailureReason } from "./scan-failure.ts";
import type { LastRun } from "./scan-status-types.ts";

type SectionTotals = OutputOf<"review.section">;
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
  readonly yourCall: YourCall | null;
  readonly unsaved: number;
  readonly bar: readonly { readonly pattern: Act | "call" | "stays"; readonly emails: number }[];
}

const actOf = (type: CleanupType, unsubscribable: number): Act =>
  SECTION_DECISION[type] === "unsubscribe" && unsubscribable === 0
    ? "archive"
    : SECTION_DECISION[type];

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

function yourCallOf(sections: Readonly<Record<CleanupType, SectionTotals>>): YourCall | null {
  const busiest = [...CLEANUP_TYPES].sort(
    (a, b) => sections[b].call.senders - sections[a].call.senders,
  )[0];
  const emails = sum(CLEANUP_TYPES.map((type) => sections[type].call.emails));
  if (busiest === undefined || emails === 0) return null;
  return { type: busiest, emails };
}

export const moveOf = (type: CleanupType, section: SectionTotals): Move => ({
  type,
  act: actOf(type, section.sure.unsubscribable),
  senders: section.sure.senders,
  unsubscribable: section.sure.unsubscribable,
  emails: section.sure.emails,
  sizeBytes: section.sure.sizeBytes,
});

export function cleanupOf(
  sections: Readonly<Record<CleanupType, SectionTotals>>,
  documents: DocumentKinds,
): Cleanup {
  const moves = CLEANUP_TYPES.map((type) => moveOf(type, sections[type]))
    .filter((move) => move.emails > 0)
    .sort((a, b) => b.emails - a.emails);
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
    yourCall: yourCallOf(sections),
    unsaved: sum(documents.map((kind) => Math.max(0, kind.count - kind.saved))),
    bar: bar.filter((part) => part.emails > 0),
  };
}

interface ScanRead {
  readonly active: boolean;
  readonly paused: boolean;
  readonly processed: number;
  readonly total: number | null;
  readonly lastRun: LastRun | null;
}

export type Reading =
  | { readonly state: "reading" | "paused"; readonly read: number; readonly toGo: number | null }
  | { readonly state: "stopped"; readonly reason: ScanFailureReason };

export function readingOf(scan: ScanRead, failure: ScanFailure | undefined): Reading | null {
  if (scan.lastRun !== null) return null;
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
