import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { ScanProgress } from "@pochimail/ui/components/scan-progress";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ActivityObject } from "@pochimail/ui/illustrations/activity-objects";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { createContext, type ReactNode, useContext, useId } from "react";
import { type ActivityEntry, drawingOf, needsLook, notesOf, titleOf } from "./activity-words.ts";

const ROW = "relative -mx-2 flex min-h-13 items-center gap-3 rounded-md px-2 py-1.5 @tablet:gap-4";
const ART = "h-9 w-11 shrink-0 @tablet:h-10 @tablet:w-13";
const FIGURE = "shrink-0 text-right font-display text-title-sm leading-none tabular-nums";
const END = "flex w-24 shrink-0 justify-center text-center @tablet:w-30";

/** The row's title, which its end control is described by. */
const TitleId = createContext<string | undefined>(undefined);

/** What can still be done about a row: cancel, undo, or a word on why not. */
export function RowEnd({
  entry,
  disabled,
  onUndo,
  onCancel,
}: {
  readonly entry: ActivityEntry;
  readonly disabled: boolean;
  readonly onUndo: () => void;
  readonly onCancel: () => void;
}) {
  const describedBy = useContext(TitleId);
  const t = useT();
  const quiet = "text-caption text-muted-foreground";
  const button = "relative z-10 h-auto min-h-8 w-full whitespace-normal";
  if (entry.undo === "cancellable")
    return (
      <Button
        variant="secondary"
        size="sm"
        className={button}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={onCancel}
      >
        {t("activity.cancel")}
      </Button>
    );
  if (entry.outcome === "pending") return <span className={quiet}>{t("activity.waiting")}</span>;
  if (entry.outcome === "cancelled") return null;
  if (entry.undo === "irreversible") return <span className={quiet}>{t("activity.cantUndo")}</span>;
  if (entry.outcome === "undone") return <span className={quiet}>{t("activity.undone")}</span>;
  if (entry.undo === "unavailable")
    return entry.outcome === "applied" ? (
      <span className={quiet}>{t("activity.undoUnavailable")}</span>
    ) : null;
  return (
    <Button
      variant="secondary"
      size="sm"
      className={button}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={onUndo}
    >
      {t(
        entry.unsubscribed > 0 && entry.kind === "archive" ? "activity.undoArchive" : "action.undo",
      )}
    </Button>
  );
}

export function ActivityRow({
  entry,
  names,
  onOpen,
  children,
}: {
  readonly entry: ActivityEntry;
  /** The senders of the row in a few words; empty when none is known. */
  readonly names: string;
  readonly onOpen: () => void;
  /** A `RowEnd`. */
  readonly children: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const titleId = useId();
  const title = titleOf(entry, t);
  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(new Date(entry.at));
  const count = entry.changedCount > 0 ? entry.changedCount : entry.messageCount;
  return (
    <li className={cn(ROW, "hover:bg-accent")}>
      <ActivityObject name={drawingOf(entry)} stray={needsLook(entry)} className={ART} />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <button
          type="button"
          title={time}
          onClick={onOpen}
          className={cn("min-w-0 text-left text-body", ROW_ACTION)}
        >
          {names === "" ? (
            <span
              id={titleId}
              className={cn("line-clamp-2 break-words", needsLook(entry) && "text-destructive")}
            >
              {title}
            </span>
          ) : (
            <>
              <span id={titleId} className="sr-only">
                {title}
              </span>{" "}
              <span className="line-clamp-2 break-words">{names}</span>
            </>
          )}
        </button>
        {notesOf(entry, t).map(({ text, alert }) => (
          <span
            key={text}
            className={cn("text-caption", alert ? "text-destructive" : "text-muted-foreground")}
          >
            {text}
          </span>
        ))}
      </div>
      {names === "" ? null : (
        <span aria-hidden="true" className={FIGURE}>
          {count.toLocaleString(locale)}
        </span>
      )}
      <div className={END}>
        <TitleId value={titleId}>{children}</TitleId>
      </div>
      <Icon name="chev" className="size-4 shrink-0 text-muted-foreground" />
    </li>
  );
}

export function UndoingRow({ entry }: { readonly entry: ActivityEntry }) {
  const t = useT();
  const title = t("activity.undoing.title", { count: entry.changedCount });
  return (
    <li aria-busy="true" className={ROW}>
      <ActivityObject name={drawingOf(entry)} className={ART} />
      <p className="m-0 min-w-0 flex-1 text-body break-words">{title}</p>
      <ScanProgress className="w-30 shrink-0">{title}</ScanProgress>
    </li>
  );
}
