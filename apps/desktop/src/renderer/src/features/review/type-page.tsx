import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { EmptyState } from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { PAGE_MAIN_CLASS, PageHeading } from "../../lib/screen-heading.tsx";
import { typeLabelKey } from "../../lib/type-labels.ts";
import { ReviewList } from "./review-list.tsx";

const isType = (id: string): id is EmailType => EMAIL_TYPES.some((type) => type === id);

/** A type's section of the sidebar: the review list of its emails. An id that is no type keeps the shared empty state. */
export function TypePage() {
  const t = useT();
  const navigate = useNavigate();
  const { typeId } = useParams({ from: "/shell/gate/type/$typeId" });
  const { review } = useSearch({ strict: false });
  const label = typeLabelKey(typeId);
  return (
    <main className={PAGE_MAIN_CLASS}>
      <PageHeading title={label === undefined ? typeId : t(label)} />
      {isType(typeId) ? (
        <ReviewList key={`${typeId}:${review ?? ""}`} type={typeId} review={review} />
      ) : (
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
      )}
    </main>
  );
}
