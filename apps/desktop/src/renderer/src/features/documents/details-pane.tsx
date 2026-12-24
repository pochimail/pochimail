import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { DEFAULT_DOCUMENT_LAYOUT } from "@pochimail/documents/model/layout";
import { placementOf } from "@pochimail/documents/policies/placement";
import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn } from "@pochimail/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useId } from "react";
import { FolderPath } from "#renderer/lib/folder-control.tsx";
import { issuerFilesQuery } from "#renderer/lib/query/document-queries.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { sizeLabel } from "#renderer/lib/size-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { DocumentSheet } from "./document-sheet.tsx";
import { monthOfYear } from "./documents-copy.ts";
import type { IssuerRow, KindRow } from "./documents-view.ts";
import { FileActions } from "./file-actions.tsx";

type DocumentFile = OutputOf<"documents.files">["files"][number];

const SHOWN_FILES = 3;
const FILE_PAGE_WIDTH = 72;
const PANE_CLASS =
  "flex min-w-0 flex-col gap-4 self-start rounded-2xl border border-border p-5 shadow-(--paper-shadow)";

export function DetailsPane({ children }: { readonly children: ReactNode }) {
  return (
    <aside
      aria-labelledby="details-title"
      className={cn(PANE_CLASS, "@min-desktop:sticky @min-desktop:top-8")}
    >
      {children}
    </aside>
  );
}

export function DetailsEmpty({ t }: { readonly t: T }) {
  return (
    <>
      <h2 id="details-title" className={SECTION_TITLE_CLASS}>
        {t("documents.pane.title")}
      </h2>
      <EmptyState
        size="panel"
        object="folder"
        title={t("documents.pane.empty.title")}
        description={t("documents.pane.empty.body")}
      />
    </>
  );
}

const dayOf = (locale: string, at: string) =>
  new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(at),
  );

function FileLine({
  file,
  mailbox,
  t,
}: {
  readonly file: DocumentFile;
  readonly mailbox: string;
  readonly t: T;
}) {
  const locale = useLocale();
  const textId = useId();
  const month = monthOfYear(
    locale,
    file.receivedAt.slice(0, 4),
    Number(file.receivedAt.slice(5, 7)),
  );
  const facts = { size: sizeLabel(file.sizeBytes, t), date: dayOf(locale, file.receivedAt) };
  return (
    <li className="flex min-w-0 items-start gap-3">
      <DocumentSheet
        preview={file.saved && file.mimeType.startsWith("image/") ? file : null}
        kind={file.kind}
        width={FILE_PAGE_WIDTH}
        className="h-11 w-9 [&_svg]:size-4"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span id={textId} className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-body font-medium">
            {t(`documents.file.${file.kind}`, { month })}
          </span>
          <span className="text-ui text-muted-foreground">
            {file.saved
              ? t("documents.file.saved", facts)
              : t("documents.file.missing", { ...facts, mailbox })}
          </span>
        </span>
        <FileActions file={file} describedBy={textId} t={t} />
      </span>
    </li>
  );
}

export function IssuerDetails({
  accountIds,
  issuer,
  name,
  kind,
  year,
  destination,
  mailbox,
  saving,
  gone,
  onSave,
  t,
}: {
  readonly accountIds: readonly string[];
  readonly issuer: IssuerRow;
  readonly name: string;
  readonly kind: DocumentKind;
  readonly year: string | undefined;
  readonly destination: KindRow["destination"];
  readonly mailbox: string;
  readonly saving: boolean;
  readonly gone: boolean;
  readonly onSave: () => void;
  readonly t: T;
}) {
  const client = useWorkerClient();
  const files = useQuery(
    issuerFilesQuery(client, { accountIds, kind, domain: issuer.domain, year }),
  );
  const shown = files.data?.files.slice(0, SHOWN_FILES) ?? [];
  const newest = shown[0];
  const missing = issuer.count - issuer.saved;
  return (
    <>
      <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="details-title" className={cn(SECTION_TITLE_CLASS, "min-w-0 truncate")} title={name}>
          {name}
        </h2>
        {issuer.domain !== "" && issuer.domain !== name && (
          <span className="min-w-0 truncate text-ui text-muted-foreground">{issuer.domain}</span>
        )}
      </header>
      <p className="m-0 -mt-2 text-ui text-muted-foreground">
        {t("documents.details.newestFirst")}
      </p>
      {files.isPending && (
        <div role="status" aria-label={t("documents.loading")} className="flex flex-col gap-3">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      )}
      {files.isError && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui">
          {t("documents.details.failed")}
          <Button variant="secondary" size="sm" onClick={() => void files.refetch()}>
            {t("documents.retry")}
          </Button>
        </p>
      )}
      {shown.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {shown.map((file) => (
            <FileLine key={`${file.accountId}/${file.id}`} file={file} mailbox={mailbox} t={t} />
          ))}
        </ul>
      )}
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 text-ui">
        <dt className="text-muted-foreground">{t("documents.details.savedTo")}</dt>
        <dd className="m-0 min-w-0">
          {destination === null ? (
            t("documents.default.none")
          ) : (
            <FolderPath folder={destination.folder} />
          )}
        </dd>
        {newest !== undefined && (
          <>
            <dt className="text-muted-foreground">{t("documents.details.named")}</dt>
            <dd className="m-0 min-w-0 truncate">
              {
                placementOf({
                  layout: DEFAULT_DOCUMENT_LAYOUT,
                  kind,
                  domain: newest.domain,
                  receivedAt: newest.receivedAt,
                  extension: newest.extension,
                  accountFolder: "",
                }).fileName
              }
            </dd>
            <dt className="text-muted-foreground">{t("documents.details.copies")}</dt>
            <dd className="m-0">
              {newest.duplicates === 0
                ? t("documents.details.copies.none")
                : t("documents.details.copies.found", { count: newest.duplicates })}
            </dd>
          </>
        )}
      </dl>
      {missing > 0 && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={saving || gone}
          onClick={onSave}
        >
          {gone
            ? t("documents.issuer.waiting", { count: missing })
            : t("documents.issuer.save", { count: missing })}
        </Button>
      )}
      <p className="m-0 text-caption text-muted-foreground">{t("documents.details.safety")}</p>
    </>
  );
}
