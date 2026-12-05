import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import type { ReviewFilter } from "../../lib/review-filter.ts";
import { PAGE_MAIN_CLASS } from "../../lib/screen-heading.tsx";
import { useSelectedAccounts } from "../../lib/use-selected-accounts.ts";
import { CleanupSection } from "./cleanup-section.tsx";
import { ReadOnlySection } from "./read-only-section.tsx";
import { isCleanupType } from "./section-plan.ts";

const isType = (id: string): id is EmailType => EMAIL_TYPES.some((type) => type === id);

/** A cleanup section for alerts, newsletters and promotions, a read-only list for the rest. */
function TypeSection({
  type,
  accountIds,
  review,
}: {
  readonly type: EmailType;
  readonly accountIds: readonly string[];
  readonly review: ReviewFilter | undefined;
}) {
  return isCleanupType(type) ? (
    <CleanupSection key={`${type}:${accountIds.join(",")}`} type={type} />
  ) : (
    <ReadOnlySection key={`${type}:${review ?? ""}`} type={type} review={review} />
  );
}

/** A type's page: a cleanup section for alerts, newsletters and promotions, a read-only list for the rest. */
export function SectionPage() {
  const t = useT();
  const navigate = useNavigate();
  const { typeId } = useParams({ from: "/shell/gate/type/$typeId" });
  const { review } = useSearch({ strict: false });
  const { accountIds, loaded } = useSelectedAccounts();
  const empty = !isType(typeId) || (loaded && accountIds.length === 0);
  return (
    <main className={`${PAGE_MAIN_CLASS} @container`}>
      {empty ? (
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
        <TypeSection type={typeId} accountIds={accountIds} review={review} />
      )}
    </main>
  );
}
