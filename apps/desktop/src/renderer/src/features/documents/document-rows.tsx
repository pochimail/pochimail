import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useId } from "react";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { dayOf, monthOfYear } from "./documents-copy.ts";
import { byMonth, type DocumentRow } from "./documents-view.ts";
import { type Opening, useOpenDocument } from "./use-open-document.ts";

const COLUMNS =
  "grid min-h-12 grid-cols-[minmax(0,1fr)_4.5rem_7rem_7.5rem_1rem] items-center gap-x-3 border-b px-2 py-2";

const keyOf = (file: DocumentRow) => `${file.accountId}/${file.id}`;

export function RowsLoading() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      <Skeleton className="h-6 w-40" />
      <div className="flex flex-col border-t">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className={COLUMNS}>
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Row({
  file,
  sender,
  opening,
  saving,
  blocked,
  onSave,
  t,
}: {
  readonly file: DocumentRow;
  readonly sender: string;
  readonly opening: Opening | null;
  readonly saving: boolean;
  readonly blocked: boolean;
  readonly onSave: () => void;
  readonly t: T;
}) {
  const locale = useLocale();
  const dateId = useId();
  const statusId = useId();
  const name = (
    <span className="block truncate text-body font-medium" title={sender}>
      {sender}
    </span>
  );
  return (
    <li className={cn(COLUMNS, "relative", opening !== null && "hover:bg-accent")}>
      {opening === null ? (
        name
      ) : (
        <button
          type="button"
          aria-label={t(`documents.row.open.${opening.target}`, { sender })}
          aria-describedby={`${dateId} ${statusId}`}
          onClick={opening.open}
          className="min-w-0 text-left outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          {name}
        </button>
      )}
      <time id={dateId} dateTime={file.receivedAt} className="text-ui text-muted-foreground">
        {dayOf(locale, file.receivedAt)}
      </time>
      <span id={statusId} className={cn("text-ui", file.saved && "text-muted-foreground")}>
        {file.saved ? t("documents.row.saved") : t("documents.row.unsaved")}
      </span>
      <span className="justify-self-end">
        {!file.saved && (
          <Button
            variant="secondary"
            size="sm"
            className="relative"
            disabled={blocked}
            aria-label={saving ? undefined : t("documents.row.save.for", { sender })}
            onClick={onSave}
          >
            {saving ? t("documents.confirm.saving") : t("documents.row.save")}
          </Button>
        )}
      </span>
      {opening !== null && (
        <Icon name={opening.target === "folder" ? "folder" : "ext"} className="size-4 text-ink-2" />
      )}
    </li>
  );
}

export function DocumentRows({
  files,
  savingId,
  blocked,
  onSave,
  t,
}: {
  readonly files: readonly DocumentRow[];
  readonly savingId: string | undefined;
  readonly blocked: boolean;
  readonly onSave: (file: DocumentRow) => void;
  readonly t: T;
}) {
  const locale = useLocale();
  const openingOf = useOpenDocument(t);
  const names = useSenderNames(
    files.flatMap((file) => {
      const messageId = parseDocumentId(file.id)?.messageId;
      return messageId === undefined ? [] : [{ accountId: file.accountId, messageId }];
    }),
  );
  const unknown = names.settled ? t("review.row.unknownSender") : "\u00a0";
  const senderOf = (file: DocumentRow) =>
    names.nameOf(file.accountId, parseDocumentId(file.id)?.messageId ?? "") ??
    file.domain ??
    unknown;
  return byMonth(files).map(({ month, rows }) => (
    <section key={month} aria-labelledby={`month-${month}`} className="flex min-w-0 flex-col gap-2">
      <h2 id={`month-${month}`} className={cn("m-0 first-letter:uppercase", SECTION_TITLE_CLASS)}>
        {monthOfYear(locale, month)}
      </h2>
      <ul className="m-0 flex list-none flex-col border-t p-0">
        {rows.map((file) => (
          <Row
            key={keyOf(file)}
            file={file}
            sender={senderOf(file)}
            opening={openingOf(file)}
            saving={savingId === file.id}
            blocked={blocked}
            onSave={() => onSave(file)}
            t={t}
          />
        ))}
      </ul>
    </section>
  ));
}
