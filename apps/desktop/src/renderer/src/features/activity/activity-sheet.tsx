import { Button } from "@pochimail/ui/components/button";
import { PickButton } from "@pochimail/ui/components/pick-button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ActivityObject } from "@pochimail/ui/illustrations/activity-objects";
import { cn } from "@pochimail/ui/lib/utils";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { activityDetailQuery, activityTarget } from "#renderer/lib/query/activity-query.ts";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import {
  type ActivityEntry,
  detailOf,
  drawingOf,
  isUnmoved,
  needsLook,
  titleOf,
} from "./activity-words.ts";
import { senderKeyOf } from "./undo-entry.ts";

type Sender = OutputOf<"activity.detail">["senders"][number];

const restorable = (sender: Sender) => sender.emails - sender.undone;

function headingOf(entry: ActivityEntry, t: T): string {
  const plain = entry.outcome === "applied" || entry.outcome === "undone";
  if (plain && (entry.kind === "archive" || entry.kind === "trash"))
    return t(`activity.sheet.${entry.kind}`, { count: entry.changedCount });
  return titleOf(entry, t);
}

function SenderLine({
  sender,
  name,
  picked,
  boxed,
  onPick,
}: {
  readonly sender: Sender;
  readonly name: string;
  /** Undefined when this sender has nothing to undo. */
  readonly picked: boolean | undefined;
  /** Other lines of the list have a box, so this one keeps its place. */
  readonly boxed: boolean;
  readonly onPick: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const undone = sender.undo === "unavailable" && sender.undone > 0;
  return (
    <li>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the pick button is the control */}
      <label
        className={cn(
          "flex min-h-11 items-center gap-3.5",
          picked !== undefined && "cursor-pointer",
        )}
      >
        {picked === undefined ? (
          boxed && <span aria-hidden="true" className="size-5 shrink-0" />
        ) : (
          <PickButton picked={picked} label={t("section.row.pick", { name })} onPick={onPick} />
        )}
        <span className="min-w-0 flex-1 break-words">{name}</span>
        {undone ? (
          <span className="text-caption text-muted-foreground">{t("activity.undone")}</span>
        ) : null}
        <span className="shrink-0 font-display text-title-sm tabular-nums">
          {(picked === undefined ? sender.emails : restorable(sender)).toLocaleString(locale)}
        </span>
      </label>
    </li>
  );
}

/** What happened to the whole action, and what Undo cannot take back. */
function SheetNotes({ entry }: { readonly entry: ActivityEntry }) {
  const t = useT();
  const words = detailOf(entry, t);
  return (
    <>
      {words === null ? null : (
        <p className={cn("m-0 text-ui break-words", needsLook(entry) && "text-destructive")}>
          {words}
        </p>
      )}
      {entry.unsubscribed > 0 || entry.kind === "unsubscribe" ? (
        <p className="m-0 text-ui">{t("activity.unsubscribeFinal")}</p>
      ) : null}
      {entry.kind === "trash" && entry.undo === "available" ? (
        <p className="m-0 text-caption text-muted-foreground">{t("activity.intro")}</p>
      ) : null}
    </>
  );
}

function DetailState({
  pending,
  failed,
  retry,
}: {
  readonly pending: boolean;
  readonly failed: boolean;
  readonly retry: () => void;
}) {
  const t = useT();
  if (failed)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-ui">
        {t("activity.error.title")}
        <Button variant="secondary" size="sm" onClick={retry}>
          {t("overview.retry")}
        </Button>
      </div>
    );
  if (!pending) return null;
  return (
    <div role="status" aria-label={t("activity.loading")} className="flex flex-col gap-3">
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} className="h-8" />
      ))}
    </div>
  );
}

function SheetBody({
  entry,
  account,
  busy,
  undoing,
  onUndo,
}: {
  readonly entry: ActivityEntry;
  readonly account: string | undefined;
  readonly busy: boolean;
  readonly undoing: boolean;
  readonly onUndo: (skipped: ReadonlySet<string>) => void;
}) {
  const t = useT();
  const client = useWorkerClient();
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const detail = useInfiniteQuery(activityDetailQuery(client, activityTarget(entry), account));
  const senders = detail.data?.pages.flatMap((page) => page.senders) ?? [];
  const { nameOf, settled } = useSenderNames(senders);
  const pickable = senders.filter((sender) => sender.undo === "available");
  const count =
    entry.changedCount -
    pickable
      .filter((sender) => skipped.has(senderKeyOf(sender)))
      .reduce((sum, sender) => sum + restorable(sender), 0);
  const toggle = (key: string) => {
    const next = new Set(skipped);
    if (!next.delete(key)) next.add(key);
    setSkipped(next);
  };
  const noneSkipped = skipped.size === 0;
  return (
    <>
      <SheetNotes entry={entry} />
      <DetailState
        pending={detail.isPending}
        failed={detail.isError}
        retry={() => void detail.refetch()}
      />
      {pickable.length > 1 ? (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3 self-start"
          onClick={() => setSkipped(noneSkipped ? new Set(pickable.map(senderKeyOf)) : new Set())}
        >
          {t(noneSkipped ? "activity.pickNone" : "activity.pickAll")}
        </Button>
      ) : null}
      <ul className="m-0 flex list-none flex-col p-0">
        {senders.map((sender) => {
          const key = senderKeyOf(sender);
          return (
            <SenderLine
              key={key}
              sender={sender}
              name={
                nameOf(sender.accountId, sender.messageId) ??
                (settled ? (sender.domain ?? t("review.row.unknownSender")) : "…")
              }
              picked={sender.undo === "available" ? !skipped.has(key) : undefined}
              boxed={pickable.length > 0}
              onPick={() => toggle(key)}
            />
          );
        })}
      </ul>
      {detail.hasNextPage ? (
        <Button
          variant="ghost"
          className="self-start"
          disabled={detail.isFetchingNextPage}
          onClick={() => void detail.fetchNextPage()}
        >
          {t("activity.more")}
        </Button>
      ) : null}
      {entry.undo === "available" ? (
        <div className="sticky -bottom-6.5 z-10 -mb-6.5 flex bg-card pt-3 pb-6.5">
          <Button
            className="h-auto min-h-9 whitespace-normal"
            disabled={busy || count === 0}
            onClick={() => onUndo(skipped)}
          >
            {undoing ? t("activity.undoing.title", { count }) : t("activity.undoCount", { count })}
          </Button>
        </div>
      ) : null}
    </>
  );
}

export function ActivitySheet({
  entry,
  onClose,
  ...body
}: {
  readonly entry: ActivityEntry;
  readonly account: string | undefined;
  readonly busy: boolean;
  readonly undoing: boolean;
  readonly onUndo: (skipped: ReadonlySet<string>) => void;
  readonly onClose: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const when = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader className="flex-row items-center gap-4">
          <ActivityObject
            name={drawingOf(entry)}
            stray={needsLook(entry)}
            className="w-21 shrink-0"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <SheetTitle className="break-words">{headingOf(entry, t)}</SheetTitle>
            <SheetDescription>{when.format(new Date(entry.at))}</SheetDescription>
            {entry.automatic || entry.accounts > 1 ? (
              <p className="m-0 flex flex-wrap gap-x-3 text-caption text-muted-foreground">
                {entry.automatic ? <span>{t("activity.automatic")}</span> : null}
                {entry.accounts > 1 ? (
                  <span>{t("activity.accounts", { count: entry.accounts })}</span>
                ) : null}
              </p>
            ) : null}
          </div>
        </SheetHeader>
        {isUnmoved(entry) ? (
          <SheetNotes entry={entry} />
        ) : (
          <SheetBody key={entry.actionId} entry={entry} {...body} />
        )}
      </SheetContent>
    </Sheet>
  );
}
