import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { PAGE_MAIN_CLASS, PageHeading, SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { DocumentRows } from "./document-rows.tsx";
import { SaveBar } from "./save-bar.tsx";
import { type SaveAnswer, useDocuments } from "./use-documents.ts";

function Note({ title, body }: { readonly title: string; readonly body: string }) {
  return (
    <section
      role="status"
      aria-live="polite"
      className="flex flex-col gap-2 rounded-xl bg-card p-5 shadow-sm"
    >
      <h2 className={SECTION_TITLE_CLASS}>{title}</h2>
      <p className="m-0 text-ui leading-normal text-muted-foreground">{body}</p>
    </section>
  );
}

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
 * The Documents library: the documents found in mail, a folder to save them to, and the saved state. The worker reads
 * names from the provider on each call; nothing here stores or logs one (ADR 0014).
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
      {first?.status === "offline" && (
        <Note title={t("documents.offline.title")} body={t("documents.offline.body")} />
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
