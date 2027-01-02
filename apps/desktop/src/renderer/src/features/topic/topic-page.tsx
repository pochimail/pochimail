import { EmptyState, EmptyStateTitle } from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadTitle } from "@pochimail/ui/components/masthead";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useNavigate, useParams } from "@tanstack/react-router";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { PageSay } from "#renderer/lib/page-say.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useTopics } from "#renderer/lib/use-topics.ts";

export function TopicPage() {
  const t = useT();
  const navigate = useNavigate();
  const { topicId } = useParams({ from: "/shell/gate/topic/$topicId" });
  const { accountIds, loaded } = useSelectedAccounts();
  const topic = useTopics(accountIds, loaded).data?.find((item) => item.id === topicId);
  return (
    <main className="@container flex w-full flex-col">
      <Masthead universe="cleanup">
        <MastheadTitle>{topic?.name ?? t("nav.topics")}</MastheadTitle>
        <PageSay
          state={{
            pose: "sleepy",
            title: t("state.emptyCategory.title"),
            action: {
              label: t("action.backToOverview"),
              run: () => void navigate({ to: "/overview" }),
            },
          }}
        />
      </Masthead>
      <PageBody page="cleanup">
        <EmptyState object="pigeonholes">
          <EmptyStateTitle>{t("cleanup.done.empty")}</EmptyStateTitle>
        </EmptyState>
      </PageBody>
    </main>
  );
}
