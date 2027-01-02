import type { OutputOf } from "#shared/ipc/contract.ts";

/** The types of email Clean up offers a move for. */
export const CLEANUP_TYPES = ["notification", "newsletter", "promotion"] as const;
export type CleanupType = (typeof CLEANUP_TYPES)[number];

export type Decision = "archive" | "unsubscribe" | "trash" | "keep";

export const SECTION_DECISION: Readonly<Record<CleanupType, Exclude<Decision, "keep">>> = {
  notification: "archive",
  newsletter: "unsubscribe",
  promotion: "trash",
};

type SectionRow = OutputOf<"review.senders">["items"][number];
type SectionTotals = OutputOf<"review.section">;

/** The decision this row can carry, or null when nothing of it is left to archive. */
export const possible = (row: SectionRow, decision: Decision): Decision | null => {
  if (decision === "unsubscribe" && row.canUnsubscribe && !row.kept) return decision;
  if (decision === "unsubscribe" || decision === "archive")
    return row.archivableEmails > 0 ? "archive" : null;
  return decision;
};

const actOf = (type: CleanupType, unsubscribable: number) =>
  SECTION_DECISION[type] === "unsubscribe" && unsubscribable === 0
    ? "archive"
    : SECTION_DECISION[type];

/** What one type's move would do, over the senders Pochimail is sure of. */
export const moveOf = (type: CleanupType, section: SectionTotals) => {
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
