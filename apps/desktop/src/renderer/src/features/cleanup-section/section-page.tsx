import { EmptyState } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useParams } from "@tanstack/react-router";
import { isCleanupType } from "#renderer/lib/cleanup-types.ts";
import { PAGE_MAIN_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { CleanupSection } from "./cleanup-section.tsx";

/** A cleanup section: alerts, newsletters or promotions. Any other type has no list (ADR 0021). */
export function SectionPage() {
  const t = useT();
  const navigate = useNavigate();
  const { typeId } = useParams({ from: "/shell/gate/type/$typeId" });
  const { accountIds, loaded } = useSelectedAccounts();
  return (
    <main className={`${PAGE_MAIN_CLASS} @container`}>
      {!isCleanupType(typeId) || (loaded && accountIds.length === 0) ? (
        <EmptyState
          className="mt-4"
          role="status"
          pose="happy"
          title={t("state.emptyCategory.title")}
          description={t("state.emptyCategory.body")}
          action={{
            label: t("action.backToOverview"),
            onClick: () => void navigate({ to: "/overview" }),
          }}
        />
      ) : (
        <CleanupSection key={`${typeId}:${accountIds.join(",")}`} type={typeId} />
      )}
    </main>
  );
}
