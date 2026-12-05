import { Button } from "@pochimail/ui/components/button";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate } from "@tanstack/react-router";
import { PAGE_MAIN_CLASS, PageHeading } from "../../lib/screen-heading.tsx";
import { hasDocuments, unsavedOf } from "./documents-view.ts";
import { type SaveAnswer, useDocuments } from "./use-documents.ts";

function resultText(t: T, answer: SaveAnswer): string {
  if (answer.status === "done")
    return t("documents.result", {
      saved: answer.saved,
      already: answer.alreadySaved,
      failed: answer.failed,
    });
  if (answer.status === "busy") return t("documents.result.busy");
  return t(answer.status === "no-folder" ? "documents.result.noFolder" : "documents.result.failed");
}

/** The Documents library: the six kinds with how many are saved, the folder each is saved to, and one save for all. */
export function DocumentsPage() {
  const t = useT();
  const navigate = useNavigate();
  const d = useDocuments();
  const found = d.kinds.data;
  const empty =
    d.noAccount || (found !== undefined && !hasDocuments(found.kinds) && found.unread === 0);
  return (
    <main className={PAGE_MAIN_CLASS}>
      <PageHeading title={t("documents.title")} />
      {d.kinds.isPending && !d.noAccount && (
        <div role="status" aria-label={t("documents.loading")} className="flex flex-col gap-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      )}
      {d.kinds.isError && (
        <EmptyState
          title={t("documents.error.title")}
          action={{ label: t("overview.retry"), onClick: () => void d.kinds.refetch() }}
        />
      )}
      {empty && (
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
      {found !== undefined && !empty && (
        <>
          <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-card p-5 shadow-sm">
            <p className="m-0 min-w-0 flex-1 text-ui break-words">
              {found.fallback === null
                ? t("documents.folder.none")
                : t("documents.folder.current", { folder: found.fallback })}
            </p>
            <Button
              variant="secondary"
              disabled={d.chooseFolder.isPending}
              onClick={() => d.chooseFolder.mutate(null)}
            >
              {t(found.fallback === null ? "documents.folder.choose" : "documents.folder.change")}
            </Button>
            <Button
              disabled={unsavedOf(found.kinds) === 0 || d.save.isPending}
              onClick={() => d.save.mutate()}
            >
              {t("documents.save", { count: unsavedOf(found.kinds) })}
            </Button>
          </section>
          {found.unread > 0 && (
            <p role="status" className="m-0 text-ui text-muted-foreground">
              {t("documents.unread", { count: found.unread })}
            </p>
          )}
          {d.save.data !== undefined && (
            <p role="status" aria-live="polite" className="m-0 text-ui text-muted-foreground">
              {resultText(t, d.save.data)}
            </p>
          )}
          {d.save.isError && (
            <p role="alert" className="m-0 text-ui text-destructive">
              {t("documents.result.failed")}
            </p>
          )}
          {d.chooseFolder.isError && (
            <p role="alert" className="m-0 text-ui text-destructive">
              {t("documents.folder.failed")}
            </p>
          )}
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {found.kinds
              .filter((kind) => kind.count > 0)
              .map((kind) => (
                <li
                  key={kind.kind}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-card p-5 shadow-sm"
                >
                  <span className="min-w-0 flex-1 text-ui font-semibold">
                    {t(`documents.kind.${kind.kind}`)}
                  </span>
                  <span className="text-ui text-muted-foreground">
                    {t("documents.progress", { saved: kind.saved, count: kind.count })}
                  </span>
                  <span className="text-ui text-muted-foreground">
                    {kind.destination === null
                      ? t("documents.folder.none")
                      : t("documents.folder.current", { folder: kind.destination.folder })}
                  </span>
                  <Button
                    variant="secondary"
                    disabled={d.chooseFolder.isPending}
                    onClick={() => d.chooseFolder.mutate(kind.kind)}
                  >
                    {t("documents.folder.change")}
                  </Button>
                </li>
              ))}
          </ul>
        </>
      )}
    </main>
  );
}
