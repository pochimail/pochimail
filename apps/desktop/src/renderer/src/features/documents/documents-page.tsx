import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { PAGE_MAIN_CLASS, PageHeading } from "../../lib/screen-heading.tsx";
import { DocumentRows } from "./document-rows.tsx";
import { SaveBar } from "./save-bar.tsx";
import { type SaveAnswer, useDocuments } from "./use-documents.ts";

function resultText(t: T, answer: SaveAnswer): string {
  if (answer.status === "done")
    return t("documents.result", {
      saved: answer.saved,
      already: answer.alreadySaved,
      failed: answer.failed,
    });
  return t(answer.status === "no-folder" ? "documents.result.noFolder" : "documents.result.failed");
}

/**
 * The Documents library: the senders whose mail carries documents, a folder to save them to, and the saved state.
 * The list comes from the store; names are read from the provider after it shows and are never stored (ADR 0014).
 */
export function DocumentsPage() {
  const t = useT();
  const navigate = useNavigate();
  const d = useDocuments();
  const { first, items } = d;
  return (
    <main className={PAGE_MAIN_CLASS}>
      <PageHeading title={t("documents.title")} />
      {d.documents.isPending && !d.noAccount && (
        <div role="status" aria-label={t("documents.loading")} className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}
      {(d.documents.isError || first?.status === "failed") && (
        <EmptyState
          title={t("documents.error.title")}
          action={{ label: t("overview.retry"), onClick: () => void d.documents.refetch() }}
        />
      )}
      {(d.noAccount || (first?.status === "ok" && items.length === 0)) && (
        <EmptyState
          role="status"
          pose="reading"
          title={t("documents.empty.title")}
          description={t("documents.empty.body")}
          action={{
            label: t("action.backToOverview"),
            onClick: () => void navigate({ to: "/overview" }),
          }}
        />
      )}
      {first?.status === "ok" && items.length > 0 && (
        <>
          <SaveBar
            folder={d.folder}
            selectedCount={d.chosen.length}
            choosing={d.chooseFolder.isPending}
            saving={d.save.isPending}
            onChoose={() => d.chooseFolder.mutate()}
            onSave={() => d.save.mutate(d.chosen)}
            t={t}
          />
          {d.answer !== undefined && (
            <p role="status" aria-live="polite" className="m-0 text-ui text-muted-foreground">
              {resultText(t, d.answer)}
            </p>
          )}
          <DocumentRows items={items} selected={d.selected} onToggle={d.toggle} t={t} />
          {d.documents.hasNextPage && (
            <Button
              variant="secondary"
              className="self-start"
              disabled={d.documents.isFetchingNextPage}
              onClick={() => void d.documents.fetchNextPage()}
            >
              {t("documents.more")}
            </Button>
          )}
        </>
      )}
    </main>
  );
}
