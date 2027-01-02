import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ResultsPreview } from "#renderer/lib/results-preview.tsx";
import { SectionTitle } from "#renderer/lib/screen-heading.tsx";
import { UnreadState } from "#renderer/lib/unread-state.tsx";
import type { OverviewView } from "./overview-state.ts";

export function NoFiguresState({ view }: { readonly view: OverviewView }) {
  const t = useT();
  if (view === "error") {
    return <UnreadState object="door" />;
  }
  if (view === "stopped") {
    return <UnreadState object="plane" />;
  }
  if (view !== "syncing") {
    return null;
  }
  return (
    <>
      <SectionTitle>{t("overview.syncing.title")}</SectionTitle>
      <ResultsPreview />
    </>
  );
}
