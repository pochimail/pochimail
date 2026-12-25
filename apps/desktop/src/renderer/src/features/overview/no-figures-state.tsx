import { EmptyState } from "@pochimail/ui/components/empty-state";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ResultsPreview } from "#renderer/lib/results-preview.tsx";
import type { ScanLineView } from "#renderer/lib/scan-line-view.ts";
import { SECTION_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import type { OverviewView } from "./overview-state.ts";

export function NoFiguresState({
  view,
  t,
  onRetry,
  onConnect,
  stopped,
}: {
  view: OverviewView;
  t: T;
  onRetry: () => void;
  onConnect: () => void;
  stopped: {
    readonly view: ScanLineView;
    readonly words: string;
    readonly act: () => void;
  };
}) {
  const copy = {
    error: {
      object: "door",
      title: t("overview.worker.unavailable"),
      action: { label: t("overview.retry"), onClick: onRetry },
    },
    empty: {
      object: "mailbox",
      title: t("overview.empty.title"),
      description: t("overview.empty.description"),
      action: { label: t("overview.empty.action"), onClick: onConnect },
    },
    stopped: {
      object: "plane",
      title: t("scan.stopped.title"),
      description: stopped.words,
      action:
        stopped.view.action === null
          ? undefined
          : {
              label: t(
                stopped.view.action === "reconnect" ? "scan.line.reconnect" : "overview.retry",
              ),
              onClick: stopped.act,
            },
    },
  } as const;
  if (view === "loading" || view === "content") return null;
  if (view === "syncing")
    return (
      <>
        <h2 className={SECTION_TITLE_CLASS}>{t("overview.syncing.title")}</h2>
        <ResultsPreview />
      </>
    );
  return (
    <>
      <EmptyState {...copy[view]} />
      {view === "empty" && <ResultsPreview />}
    </>
  );
}
