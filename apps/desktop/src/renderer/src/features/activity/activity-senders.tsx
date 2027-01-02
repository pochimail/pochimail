import { Button } from "@pochimail/ui/components/button";
import { PickButton } from "@pochimail/ui/components/pick-button";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { type ReactNode, useContext, useState } from "react";
import { LoadMore } from "#renderer/lib/load-more.tsx";
import { activityDetailQuery } from "#renderer/lib/query/activity-query.ts";
import { useMoving } from "#renderer/lib/query/review-queries.ts";
import { RetryButton, RetryLine } from "#renderer/lib/retry-line.tsx";
import { senderLabel, useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { activityTarget, senderKeyOf } from "#shared/undo-entry.ts";
import type { ActivityEntry } from "./activity-words.ts";
import { UndoingId } from "./use-activity-undo.ts";

type Sender = OutputOf<"activity.detail">["senders"][number];

const restorable = (sender: Sender) => sender.emails - sender.undone;

function SenderLine({
  sender,
  name,
  children,
}: {
  readonly sender: Sender;
  readonly name: string;
  /** The line's box, or the room of one where other lines have a box. */
  readonly children: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const undone = sender.undo === "unavailable" && sender.undone > 0;
  return (
    <li>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the pick button is the control */}
      <label className="flex min-h-11 items-center gap-3.5 has-[button]:cursor-pointer">
        {children}
        <span className="min-w-0 flex-1 break-words">{name}</span>
        {undone ? (
          <span className="text-caption text-muted-foreground">{t("activity.undone")}</span>
        ) : null}
        <span className="shrink-0 font-display text-title-sm tabular-nums">
          {(sender.undo === "available" ? restorable(sender) : sender.emails).toLocaleString(
            locale,
          )}
        </span>
      </label>
    </li>
  );
}

function SendersLoading() {
  const t = useT();
  return (
    <div role="status" aria-label={t("activity.loading")} className="flex flex-col gap-3">
      {[0, 1, 2].map((row) => (
        <Skeleton key={row} className="h-8" />
      ))}
    </div>
  );
}

/** The senders of a moved row, all picked to start, and the Undo of those still picked. */
export function ActivitySenders({
  entry,
  onUndo,
}: {
  readonly entry: ActivityEntry;
  readonly onUndo: (skipped: ReadonlySet<string>) => void;
}) {
  const t = useT();
  const client = useWorkerClient();
  const { account } = useSearch({ strict: false });
  const busy = useMoving();
  const undoing = useContext(UndoingId) === entry.actionId;
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const detail = useInfiniteQuery(activityDetailQuery(client, activityTarget(entry), account));
  const senders = detail.data?.pages.flatMap((page) => page.senders) ?? [];
  const names = useSenderNames(senders);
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
  const boxOf = (sender: Sender, name: string) =>
    sender.undo !== "available" ? (
      pickable.length > 0 && <span aria-hidden="true" className="size-5 shrink-0" />
    ) : (
      <PickButton
        pressed={!skipped.has(senderKeyOf(sender))}
        aria-label={t("section.row.pick", { name })}
        onClick={() => toggle(senderKeyOf(sender))}
      />
    );
  return (
    <>
      {detail.isError && (
        <RetryLine>
          {t("activity.error.title")}
          <RetryButton onClick={() => void detail.refetch()} />
        </RetryLine>
      )}
      {detail.isPending && <SendersLoading />}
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
          const name = senderLabel(sender, names, t);
          return (
            <SenderLine key={senderKeyOf(sender)} sender={sender} name={name}>
              {boxOf(sender, name)}
            </SenderLine>
          );
        })}
      </ul>
      <LoadMore pages={detail} variant="ghost">
        {t("activity.more")}
      </LoadMore>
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
