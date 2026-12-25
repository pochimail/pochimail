import type { DocumentKind } from "@pochimail/documents/model/document-kind";
import { Button } from "@pochimail/ui/components/button";
import { KindIcon } from "@pochimail/ui/components/kind-icon";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@pochimail/ui/components/tabs";
import { type T, useLocale } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { ReactNode } from "react";
import { FolderText } from "#renderer/lib/folder-control.tsx";
import { DocumentRows, RowsLoading } from "./document-rows.tsx";
import { destinationText } from "./documents-copy.ts";
import type { DocumentRow, Kinds } from "./documents-view.ts";
import type { useDocumentFiles } from "./use-document-files.ts";

export function Library({
  found,
  shown,
  list,
  other,
  savingId,
  blocked,
  onShow,
  onSave,
  onChangeFolder,
  t,
}: {
  readonly found: Kinds;
  readonly shown: DocumentKind;
  readonly list: ReturnType<typeof useDocumentFiles>;
  readonly other: ReactNode;
  readonly savingId: string | undefined;
  readonly blocked: boolean;
  readonly onShow: (kind: DocumentKind) => void;
  readonly onSave: (file: DocumentRow) => void;
  readonly onChangeFolder: (kind: DocumentKind) => void;
  readonly t: T;
}) {
  const locale = useLocale();
  const { query, files } = list;
  const destination = found.kinds.find((row) => row.kind === shown)?.destination ?? null;
  return (
    <Tabs
      value={shown}
      onValueChange={(value) => {
        const next = found.kinds.find((row) => row.kind === value)?.kind;
        if (next !== undefined) onShow(next);
      }}
      className="min-w-0 gap-4"
    >
      <TabsList className="grid w-full grid-cols-6 items-stretch gap-2 rounded-none bg-transparent p-0">
        {found.kinds.map((row) => (
          <TabsTrigger
            key={row.kind}
            value={row.kind}
            disabled={row.count === 0}
            className="min-w-0 flex-col justify-start gap-1 rounded-2xl border-2 bg-(--u-wall) px-1 pt-3 pb-2 text-center font-medium whitespace-normal disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-foreground data-[state=active]:bg-(--u-wall)"
            data-u="documents"
          >
            <KindIcon kind={row.kind} className="h-20 w-full" />
            <span className="wrap-break-word">{t(`documents.kind.${row.kind}`)}</span>{" "}
            <span className="mt-auto font-display text-title-sm text-foreground tabular-nums">
              {row.count.toLocaleString(locale)}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={shown} className="flex min-w-0 flex-col gap-6">
        <p className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-3 text-ui">
          <span className="min-w-0 wrap-anywhere text-muted-foreground">
            {destination?.own ? (
              <FolderText
                path={destination.folder}
                say={(folder) => destinationText(t, { ...destination, folder })}
              />
            ) : (
              destinationText(t, destination)
            )}
          </span>
          <Button
            variant="link"
            size="sm"
            className="h-auto min-h-0 p-0"
            aria-label={t("documents.change.for", { kind: t(`documents.kind.${shown}`) })}
            onClick={() => onChangeFolder(shown)}
          >
            {t("documents.change")}
          </Button>
        </p>
        {other}
        {query.isError && (
          <p role="alert" className="m-0 flex flex-wrap items-center gap-3 text-ui">
            {t("documents.error.title")}
            <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
              {t("documents.retry")}
            </Button>
          </p>
        )}
        {query.isPending && (
          <div role="status" aria-label={t("documents.loading")}>
            <RowsLoading />
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-6" inert={query.isPlaceholderData}>
          <DocumentRows files={files} savingId={savingId} blocked={blocked} onSave={onSave} t={t} />
        </div>
        {query.hasNextPage && (
          <Button
            variant="ghost"
            className="self-start"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {t("documents.more")}
          </Button>
        )}
      </TabsContent>
    </Tabs>
  );
}
