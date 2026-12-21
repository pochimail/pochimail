import { EmptyState } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useParams } from "@tanstack/react-router";
import { CleanupMasthead } from "#renderer/lib/cleanup-masthead.tsx";
import { isCleanupType } from "#renderer/lib/cleanup-types.ts";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { CleanupSection } from "./cleanup-section.tsx";

export function SectionPage() {
  const t = useT();
  const navigate = useNavigate();
  const { typeId } = useParams({ from: "/shell/gate/type/$typeId" });
  const { accountIds, loaded } = useSelectedAccounts();
  return (
    <main className="@container flex w-full flex-col">
      {!isCleanupType(typeId) || (loaded && accountIds.length === 0) ? (
        <>
          <CleanupMasthead title={t("nav.cleanUp")} />
          <PageBody page="cleanup">
            <EmptyState
              role="status"
              object="pigeonholes"
              title={t("state.emptyCategory.title")}
              description={t("state.emptyCategory.body")}
              action={{
                label: t("action.backToOverview"),
                onClick: () => void navigate({ to: "/overview" }),
              }}
            />
          </PageBody>
        </>
      ) : (
        <CleanupSection key={`${typeId}:${accountIds.join(",")}`} type={typeId} />
      )}
    </main>
  );
}
