import { Button } from "@pochimail/ui/components/button";
import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { ScanProgress } from "@pochimail/ui/components/scan-progress";
import { segmentVariants } from "@pochimail/ui/components/storage-bar";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import type { ReactNode } from "react";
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

const ICON: Readonly<Record<ActivityEntry["kind"], IconName>> = {
  archive: "archive",
  trash: "trash",
  unsubscribe: "unsub",
  unarchive: "undo",
  untrash: "undo",
  other: "archive",
};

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
  const stillLeft = entry.unsubscribed > 0;
  if (entry.undoFailed)
    return t(stillLeft ? "activity.undoFailed.unsubscribed.detail" : "activity.undoFailed.detail");
  if (entry.outcome === "failed") return t("activity.failed.detail");
  if (entry.outcome === "refused") return t("activity.refused.detail");
  if (entry.outcome === "undone")
    return t(stillLeft ? "activity.undone.unsubscribed.detail" : "activity.undone.detail");
  if (entry.outcome === "partial")
    return t("activity.partial.detail", {
      rest: entry.messageCount - entry.changedCount,
      changed: entry.changedCount,
    });
  return entry.kind === "archive" || entry.kind === "trash" || entry.kind === "unsubscribe"
    ? t(`${KEY[entry.kind]}.detail`)
    : t("activity.restored.detail");
};

function Final({ children }: { readonly children: string }) {
  return (
    <span className="flex items-center gap-1 text-caption whitespace-nowrap text-muted-foreground">
      <Icon name="lock" />
      {children}
    </span>
  );
}

function UndoEnd({
  entry,
  busy,
  onUndo,
}: {
  readonly entry: ActivityEntry;
  readonly busy: boolean;
  readonly onUndo: () => void;
}) {
  const t = useT();
  const undoArchive = entry.unsubscribed > 0 && entry.kind === "archive";
  return (
    <>
      {entry.unsubscribed > 0 ? <Final>{t("activity.unsubscribeFinal")}</Final> : null}
      <Button
        variant={undoArchive ? "ghost" : "secondary"}
        size="sm"
        disabled={busy}
        onClick={onUndo}
      >
        {entry.outcome === "partial"
          ? t("activity.undoCount", { count: entry.changedCount })
          : t(undoArchive ? "activity.undoArchive" : "action.undo")}
      </Button>
    </>
  );
}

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
  if (entry.undo === "irreversible")
    return (
      <Final>
        {t(entry.kind === "unsubscribe" ? "activity.unsubscribeFinal" : "activity.cantUndo")}
      </Final>
    );
  if (entry.outcome === "undone")
    return <span className="text-ui font-semibold">{t("activity.undone")}</span>;
  if (entry.undo === "unavailable")
    return entry.outcome === "applied" ? (
      <span className="text-ui text-muted-foreground">{t("activity.undoUnavailable")}</span>
    ) : null;
  return <UndoEnd entry={entry} busy={busy} onUndo={onUndo} />;
}

function SplitMeter({ entry }: { readonly entry: ActivityEntry }) {
  const rest = entry.messageCount - entry.changedCount;
  return (
    <span aria-hidden="true" className="hidden h-1.5 w-30 shrink-0 gap-0.5 @desktop:flex">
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

function Glyph({ look, children }: { readonly look: boolean; readonly children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-md [&_svg]:size-4",
        look ? "border border-dashed border-foreground-tertiary" : "bg-muted",
      )}
    >
      {children}
    </span>
  );
}

function When({ at, children }: { readonly at: string; readonly children: string }) {
  return (
    <time
      dateTime={at}
      className="hidden w-16 shrink-0 text-right text-ui tabular-nums text-muted-foreground @tablet:block"
    >
      {children}
    </time>
  );
}

const LINE = "flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2";
const TEXT = "flex min-w-0 flex-1 basis-56 items-center gap-4";
const END = "flex flex-wrap items-center justify-end gap-x-3 gap-y-1 @tablet:min-w-60";
const TITLE = "m-0 line-clamp-2 text-body font-semibold break-words";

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
  const icon = look ? "warn" : ICON[entry.kind];
  const detail = detailOf(entry, t);
  return (
    <li className="flex flex-col gap-2 border-b py-3">
      <div className={LINE}>
        <div className={TEXT}>
          <Glyph look={look}>
            <Icon name={icon} />
          </Glyph>
          <div className="min-w-0 flex-1">
            <p className={TITLE}>{titleOf(entry, t)}</p>
            {look && entry.accounts < 2 ? null : (
              <p className="m-0 text-ui break-words text-muted-foreground">
                {[
                  entry.accounts > 1 ? t("activity.accounts", { count: entry.accounts }) : null,
                  look ? null : detail,
                ]
                  .filter((part) => part !== null)
                  .join(" · ")}
              </p>
            )}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-4">
          <SplitMeter entry={entry} />
          <When at={entry.at}>{time}</When>
          <div className={END}>
            <Trailing entry={entry} busy={busy} onUndo={onUndo} />
          </div>
        </div>
      </div>
      {look ? (
        <p className="m-0 flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-ui break-words">
          <Icon name="warn" className="mt-0.5 size-3.5" />
          {detail}
        </p>
      ) : null}
    </li>
  );
}

export function UndoingRow({
  entry,
  time,
}: {
  readonly entry: ActivityEntry;
  readonly time: string;
}) {
  const t = useT();
  const title = t("activity.undoing.title", { count: entry.changedCount });
  return (
    <li aria-busy="true" className="flex flex-col gap-2 border-b py-3">
      <div className={LINE}>
        <div className={TEXT}>
          <Glyph look={false}>
            <Icon name="undo" />
          </Glyph>
          <div className="min-w-0 flex-1">
            <p className={TITLE}>{title}</p>
            <p className="m-0 text-ui break-words text-muted-foreground">
              {t("activity.undoing.detail")}
            </p>
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-4">
          <ScanProgress className="w-30">{title}</ScanProgress>
          <When at={entry.at}>{time}</When>
          <div className={END} />
        </div>
      </div>
    </li>
  );
}
