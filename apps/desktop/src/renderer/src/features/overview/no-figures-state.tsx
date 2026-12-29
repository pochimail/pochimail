import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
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
      {view === "error" && (
        <EmptyState object="door">
          <EmptyStateTitle>{t("overview.worker.unavailable")}</EmptyStateTitle>
          <EmptyStateActions>
            <Button onClick={onRetry}>{t("overview.retry")}</Button>
          </EmptyStateActions>
        </EmptyState>
      )}
      {view === "empty" && (
        <EmptyState object="mailbox">
          <EmptyStateTitle>{t("overview.empty.title")}</EmptyStateTitle>
          <EmptyStateDescription>{t("overview.empty.description")}</EmptyStateDescription>
          <EmptyStateActions>
            <Button onClick={onConnect}>{t("overview.empty.action")}</Button>
          </EmptyStateActions>
        </EmptyState>
      )}
      {view === "stopped" && (
        <EmptyState object="plane">
          <EmptyStateTitle>{t("scan.stopped.title")}</EmptyStateTitle>
          <EmptyStateDescription>{stopped.words}</EmptyStateDescription>
          <EmptyStateActions>
            {stopped.view.action !== null && (
              <Button onClick={stopped.act}>
                {t(stopped.view.action === "reconnect" ? "scan.line.reconnect" : "overview.retry")}
              </Button>
            )}
          </EmptyStateActions>
        </EmptyState>
      )}
      {view === "empty" && <ResultsPreview />}
    </>
  );
}
