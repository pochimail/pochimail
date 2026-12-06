import { Button } from "@pochimail/ui/components/button";
import { segmentVariants } from "@pochimail/ui/components/storage-bar";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { Archive, Lock, MailX, Trash2, TriangleAlert, Undo2 } from "lucide-react";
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

const ICON = {
  archive: Archive,
  trash: Trash2,
  unsubscribe: MailX,
  unarchive: Undo2,
  untrash: Undo2,
  other: Archive,
} as const;

/** Some or all of it did not go through, or its undo did not: the row asks for a look. */
const needsLook = (entry: ActivityEntry) =>
  entry.outcome === "partial" || entry.outcome === "failed" || entry.undoFailed;

const titleOf = (entry: ActivityEntry, t: T): string => {
  const params = { count: entry.messageCount };
  if (entry.outcome === "failed") return t("activity.failed.title", params);
  if (entry.outcome === "refused") return t("activity.refused.title", params);
  if (entry.outcome === "partial")
    return t("activity.partial.title", { ...params, changed: entry.changedCount });
  if (entry.unsubscribed > 0 && (entry.kind === "archive" || entry.kind === "trash"))
    return t(
      entry.kind === "archive" ? "activity.leftAndArchived.title" : "activity.leftAndTrashed.title",
      {
        ...params,
        senders: entry.unsubscribed,
      },
    );
  return t(`${KEY[entry.kind]}.title`, params);
};

const detailOf = (entry: ActivityEntry, t: T): string => {
  if (entry.undoFailed) return t("activity.undoFailed.detail");
  if (entry.outcome === "failed") return t("activity.failed.detail");
  if (entry.outcome === "refused") return t("activity.refused.detail");
  if (entry.outcome === "undone") return t("activity.undone.detail");
  if (entry.outcome === "partial")
    return t("activity.partial.detail", {
      rest: entry.messageCount - entry.changedCount,
      changed: entry.changedCount,
    });
  return entry.kind === "archive" || entry.kind === "trash" || entry.kind === "unsubscribe"
    ? t(`${KEY[entry.kind]}.detail`)
    : t("activity.restored.detail");
};

/** What stands at the end of a row: Undo for what changed, or why there is none. */
function Trailing({
  entry,
  busy,
  onUndo,
}: {
  readonly entry: ActivityEntry;
  readonly busy: boolean;
  readonly onUndo: () => void;
}) {
  const t = useT();
  if (entry.undo === "available")
    return (
      <>
        {entry.unsubscribed > 0 ? (
          <span className="flex items-center gap-1.5 text-ui text-muted-foreground">
            <Lock aria-hidden="true" className="size-3.5" />
            {t("activity.unsubscribeFinal")}
          </span>
        ) : null}
        <Button variant="secondary" size="sm" disabled={busy} onClick={onUndo}>
          {entry.outcome === "partial"
            ? t("activity.undoCount", { count: entry.changedCount })
            : t("action.undo")}
        </Button>
      </>
    );
  if (entry.undo === "irreversible")
    return (
      <span className="flex items-center gap-1.5 text-ui font-semibold">
        <Lock aria-hidden="true" className="size-3.5" />
        {t("activity.cantUndo")}
      </span>
    );
  if (entry.outcome === "undone")
    return <span className="text-ui font-semibold">{t("activity.undone")}</span>;
  if (entry.outcome === "applied")
    return <span className="text-ui text-muted-foreground">{t("activity.undoUnavailable")}</span>;
  return null;
}

/** Changed solid, not changed hatched: the title says the same in words, so the meter is not read. */
function SplitMeter({ entry }: { readonly entry: ActivityEntry }) {
  const rest = entry.messageCount - entry.changedCount;
  return (
    <span aria-hidden="true" className="hidden h-1.5 w-30 shrink-0 gap-0.5 @tablet:flex">
      {entry.changedCount > 0 ? (
        <span
          className={cn(segmentVariants({ pattern: "solid" }), "rounded-full")}
          style={{ flex: `${entry.changedCount} 1 0` }}
        />
      ) : null}
      {rest > 0 ? (
        <span
          className={cn(segmentVariants({ pattern: "hatched" }), "rounded-full")}
          style={{ flex: `${rest} 1 0` }}
        />
      ) : null}
    </span>
  );
}

/** One confirmation as one row: what happened, across its accounts, the time and the way back. Counts only, never mail content. */
export function ActivityRow({
  entry,
  time,
  busy,
  onUndo,
}: {
  readonly entry: ActivityEntry;
  readonly time: string;
  readonly busy: boolean;
  readonly onUndo: () => void;
}) {
  const t = useT();
  const look = needsLook(entry);
  const Icon = look ? TriangleAlert : ICON[entry.kind];
  const detail = detailOf(entry, t);
  return (
    <li className="flex flex-col gap-2 border-b py-3">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-md",
            look ? "border border-dashed border-foreground-tertiary" : "bg-muted",
          )}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-body font-semibold break-words">{titleOf(entry, t)}</p>
          {look && entry.accounts < 2 ? null : (
            <p className="m-0 text-ui text-muted-foreground">
              {[
                entry.accounts > 1 ? t("activity.accounts", { count: entry.accounts }) : null,
                look ? null : detail,
              ]
                .filter((part) => part !== null)
                .join(" · ")}
            </p>
          )}
        </div>
        <SplitMeter entry={entry} />
        <time dateTime={entry.at} className="shrink-0 text-ui tabular-nums text-muted-foreground">
          {time}
        </time>
        <div className="flex min-w-40 shrink-0 items-center justify-end gap-3">
          <Trailing entry={entry} busy={busy} onUndo={onUndo} />
        </div>
      </div>
      {look ? (
        <p className="m-0 flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-ui">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          {detail}
        </p>
      ) : null}
    </li>
  );
}
