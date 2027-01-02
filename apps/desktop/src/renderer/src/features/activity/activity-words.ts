import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ActivityObjectName } from "@pochimail/ui/illustrations/activity-objects";
import type { OutputOf } from "#shared/ipc/contract.ts";

export type ActivityEntry = OutputOf<"activity.list">["entries"][number];

const KEY = {
  archive: "activity.archived",
  trash: "activity.trash",
  unsubscribe: "activity.unsubscribe",
  unarchive: "activity.restored",
  untrash: "activity.restored",
  other: "activity.other",
} as const;

const DRAWING: Readonly<Record<ActivityEntry["kind"], ActivityObjectName>> = {
  archive: "archive",
  trash: "trash",
  unsubscribe: "unsubscribe",
  unarchive: "archive",
  untrash: "trash",
  other: "archive",
};

export const drawingOf = (entry: ActivityEntry): ActivityObjectName => DRAWING[entry.kind];

/** Waiting or cancelled: nothing moved, so there are no senders to open or mail to put back. */
export const isUnmoved = (entry: ActivityEntry) =>
  entry.outcome === "pending" || entry.outcome === "cancelled";

export const needsLook = (entry: ActivityEntry) =>
  entry.outcome === "partial" || entry.outcome === "failed" || entry.undoFailed;

export const titleOf = (entry: ActivityEntry, t: T): string => {
  const params = { count: entry.messageCount };
  if (entry.outcome === "cancelled") return t("activity.cancelled.title", params);
  if (entry.outcome === "pending")
    return t(
      entry.kind === "trash" ? "activity.pending.trash.title" : "activity.pending.archive.title",
      params,
    );
  if (entry.outcome === "failed") return t("activity.failed.title", params);
  if (entry.outcome === "refused") return t("activity.refused.title", params);
  if (entry.outcome === "partial")
    return t("activity.partial.title", { ...params, changed: entry.changedCount });
  if (entry.unsubscribed > 0 && (entry.kind === "archive" || entry.kind === "trash"))
    return t(
      entry.kind === "archive" ? "activity.leftAndArchived.title" : "activity.leftAndTrashed.title",
      { ...params, senders: entry.unsubscribed },
    );
  return t(`${KEY[entry.kind]}.title`, params);
};

export const detailOf = (entry: ActivityEntry, t: T): string | null => {
  const stillLeft = entry.unsubscribed > 0;
  if (entry.outcome === "cancelled") return t("activity.cancelled.detail");
  if (entry.outcome === "pending")
    return t(
      entry.undo === "cancellable" ? "activity.pending.detail" : "activity.pending.sent.detail",
    );
  if (entry.undoFailed)
    return t(stillLeft ? "activity.undoFailed.unsubscribed.detail" : "activity.undoFailed.detail");
  if (entry.outcome === "failed") return t("activity.failed.detail");
  if (entry.outcome === "refused") return t("activity.refused.detail");
  if (entry.outcome === "undone")
    return stillLeft ? t("activity.undone.unsubscribed.detail") : null;
  if (entry.outcome === "partial")
    return t("activity.partial.detail", {
      rest: entry.messageCount - entry.changedCount,
      changed: entry.changedCount,
    });
  return null;
};

/** The exceptions a row says without being opened; `alert` ones are coloured. */
export function notesOf(entry: ActivityEntry, t: T): { text: string; alert: boolean }[] {
  const rest = entry.messageCount - entry.changedCount;
  return [
    entry.outcome === "partial" && rest > 0
      ? { text: t("activity.note.unchanged", { count: rest }), alert: true }
      : null,
    entry.undoFailed ? { text: t("activity.note.undoFailed"), alert: true } : null,
    entry.restored > 0
      ? { text: t("activity.note.restored", { count: entry.restored }), alert: false }
      : null,
    entry.unsubscribed > 0
      ? { text: t("activity.note.unsubscribed", { count: entry.unsubscribed }), alert: false }
      : null,
    entry.automatic ? { text: t("activity.automatic"), alert: false } : null,
  ].filter((note) => note !== null);
}

/** What the log itself shows, apart from what stops the mail. */
export type Log = "failed" | "loading" | "empty" | "listed";

export const logOf = (
  list: { readonly isPending: boolean; readonly isError: boolean },
  pages: number,
): Exclude<Log, "empty"> => {
  if (list.isError && pages === 0) return "failed";
  return list.isPending ? "loading" : "listed";
};
