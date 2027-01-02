import {
  Sheet,
  SheetContent,
  SheetCornerClose,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@pochimail/ui/components/sheet";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ActivityObject } from "@pochimail/ui/illustrations/activity-objects";
import { cn } from "@pochimail/ui/lib/utils";
import type { ReactNode } from "react";
import { type ActivityEntry, detailOf, drawingOf, needsLook, titleOf } from "./activity-words.ts";

function headingOf(entry: ActivityEntry, t: T): string {
  const plain = entry.outcome === "applied" || entry.outcome === "undone";
  if (plain && (entry.kind === "archive" || entry.kind === "trash"))
    return t(`activity.sheet.${entry.kind}`, { count: entry.changedCount });
  return titleOf(entry, t);
}

/** What happened to the whole action, and what Undo cannot take back. */
export function SheetNotes({ entry }: { readonly entry: ActivityEntry }) {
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

export function ActivitySheet({
  entry,
  onClose,
  children,
}: {
  readonly entry: ActivityEntry;
  readonly onClose: () => void;
  readonly children: ReactNode;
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
        {children}
        <SheetCornerClose />
      </SheetContent>
    </Sheet>
  );
}
