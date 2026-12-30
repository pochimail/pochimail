import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useParams } from "@tanstack/react-router";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { PAGE_MAIN_CLASS, PAGE_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useTopics } from "#renderer/lib/use-topics.ts";

export function TopicPage() {
  const t = useT();
  const navigate = useNavigate();
  const { topicId } = useParams({ from: "/shell/gate/topic/$topicId" });
  const { accountIds, loaded } = useSelectedAccounts();
  const topic = useTopics(accountIds, loaded).data?.find((item) => item.id === topicId);
  return (
    <main className={PAGE_MAIN_CLASS}>
      <h1 className={PAGE_TITLE_CLASS}>{topic?.name ?? t("nav.topics")}</h1>
      <EmptyCategoryState className="mt-4" onAction={() => void navigate({ to: "/overview" })} />
    </main>
  );
}
