import { parseDocumentId } from "@pochimail/documents/model/saved-document";
import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { useId, useState } from "react";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { DocumentSheet } from "./document-sheet.tsx";
import { dayOf, monthOfYear } from "./documents-copy.ts";
import { byMonth, type DocumentRow, type KindRow } from "./documents-view.ts";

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
  onOpen,
  saving,
  blocked,
  onSave,
}: {
  readonly file: DocumentRow;
  readonly sender: string | undefined;
  readonly onOpen: () => void;
  readonly saving: boolean;
  readonly blocked: boolean;
  readonly onSave: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const dateId = useId();
  const statusId = useId();
  const named = sender ?? t("review.row.unknownSender");
  const shown = sender ?? "\u00a0";
  return (
    <li className={cn(COLUMNS, "relative hover:bg-accent")}>
      <button
        type="button"
        aria-label={t("documents.row.open", { sender: named })}
        aria-describedby={`${dateId} ${statusId}`}
        onClick={onOpen}
        className={cn("min-w-0 text-left", ROW_ACTION)}
      >
        <span className="block truncate text-body font-medium" title={sender}>
          {shown}
        </span>
      </button>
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
            aria-label={saving ? undefined : t("documents.row.save.for", { sender: named })}
            onClick={onSave}
          >
            {saving ? t("documents.confirm.saving") : t("documents.row.save")}
          </Button>
        )}
      </span>
      <Icon name="chev" className="size-4 text-ink-2" />
    </li>
  );
}

export function DocumentRows({
  files,
  savingId,
  blocked,
  onSave,
  destination,
  problemOf,
}: {
  readonly files: readonly DocumentRow[];
  readonly destination: KindRow["destination"];
  readonly problemOf: (file: DocumentRow) => string | undefined;
  readonly savingId: string | undefined;
  readonly blocked: boolean;
  readonly onSave: (file: DocumentRow) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [openedKey, setOpenedKey] = useState((): string | null => null);
  const opened = files.find((file) => keyOf(file) === openedKey);
  const names = useSenderNames(
    files.flatMap((file) => {
      const messageId = parseDocumentId(file.id)?.messageId;
      return messageId === undefined ? [] : [{ accountId: file.accountId, messageId }];
    }),
  );
  const unknown = names.settled ? t("review.row.unknownSender") : undefined;
  const knownSender = (file: DocumentRow) =>
    names.nameOf(file.accountId, parseDocumentId(file.id)?.messageId ?? "") ?? file.domain;
  const senderOf = (file: DocumentRow) => knownSender(file) ?? unknown;
  const months = byMonth(files).map(({ month, rows }) => (
    <section key={month} aria-labelledby={`month-${month}`} className="flex min-w-0 flex-col gap-2">
      <SectionTitle id={`month-${month}`} className="m-0 first-letter:uppercase">
        {monthOfYear(locale, month)}
      </SectionTitle>
      <ul className="m-0 flex list-none flex-col border-t p-0">
        {rows.map((file) => (
          <Row
            key={keyOf(file)}
            file={file}
            sender={senderOf(file)}
            onOpen={() => setOpenedKey(keyOf(file))}
            saving={savingId === file.id}
            blocked={blocked}
            onSave={() => onSave(file)}
          />
        ))}
      </ul>
    </section>
  ));
  return (
    <>
      {months}
      {opened !== undefined && (
        <DocumentSheet
          file={opened}
          sender={knownSender(opened) ?? t("review.row.unknownSender")}
          destination={destination}
          save={{
            saving: savingId === opened.id,
            blocked,
            problem: problemOf(opened),
            onSave: () => onSave(opened),
          }}
          onClose={() => setOpenedKey(null)}
        />
      )}
    </>
  );
}
