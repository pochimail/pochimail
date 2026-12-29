import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Masthead, MastheadSay, MastheadTitle } from "@pochimail/ui/components/masthead";
import { PochiPresence } from "@pochimail/ui/components/pochi-presence";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import type { Reading } from "#renderer/lib/moves.ts";
import { PageBody } from "#renderer/lib/page-body.tsx";
import { servicesQuery } from "#renderer/lib/query/overview-queries.ts";
import { type PochiWords, readingWords } from "#renderer/lib/reading-copy.ts";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { ServiceLevels, ServiceLevelsLoading } from "./service-levels.tsx";

type Groups = OutputOf<"services.overview">["groups"];

const totalOf = (groups: Groups) => groups.reduce((sum, group) => sum + group.count, 0);

function wordsOf(
  groups: Groups | undefined,
  reading: Reading | null,
  device: string,
  t: T,
): PochiWords | undefined {
  if (reading?.state === "reading")
    return {
      pose: "thinking",
      title: t("services.reading.title"),
      detail: t("services.reading.detail"),
    };
  if (reading !== null) {
    const { pose, title } = readingWords(reading, t);
    return { pose, title };
  }
  if (groups === undefined) return { pose: "thinking", title: t("services.loading") };
  const total = totalOf(groups);
  if (total === 0) return undefined;
  const matter = totalOf(groups.filter(({ level }) => level !== "look" && level !== "mail"));
  return {
    pose: "idle",
    title: t("services.say", { count: total }),
    detail:
      matter === 0
        ? t("services.local", { device })
        : t("services.matter", { count: matter, device }),
  };
}

export function ServicesPage() {
  const t = useT();
  const device = useDeviceLabel();
  const navigate = useNavigate();
  const client = useWorkerClient();
  const { accountIds, selected, loaded } = useSelectedAccounts();
  const { reading } = useReading(accountIds);
  const noAccount = loaded && accountIds.length === 0;
  const services = useQuery({
    ...servicesQuery(client, selected ?? undefined),
    enabled: loaded && !noAccount,
  });
  const groups = services.data?.groups;
  const words = noAccount || services.isError ? undefined : wordsOf(groups, reading, device, t);
  const found = groups !== undefined && totalOf(groups) > 0;
  const toOverview = () => void navigate({ to: "/overview" });
  return (
    <main className="@container flex w-full flex-col">
      <Masthead u="setup">
        <MastheadTitle>{t("services.title")}</MastheadTitle>
        {words !== undefined && (
          <div aria-live="polite">
            <MastheadSay
              size="sm"
              pochi={<PochiPresence state={words.pose} size="sm" />}
              lead={words.detail}
            >
              {words.title}
            </MastheadSay>
          </div>
        )}
      </Masthead>
      <PageBody page="services">
        {noAccount && <EmptyCategoryState onAction={toOverview} />}
        {services.isError && (
          <EmptyState role="alert" object="pigeonholes">
            <EmptyStateTitle>{t("services.error")}</EmptyStateTitle>
            <EmptyStateActions>
              <Button onClick={() => void services.refetch()}>{t("overview.retry")}</Button>
            </EmptyStateActions>
          </EmptyState>
        )}
        {!noAccount && services.isPending && <ServiceLevelsLoading />}
        {groups !== undefined && (found || reading !== null) && <ServiceLevels groups={groups} />}
        {groups !== undefined && !found && reading === null && (
          <EmptyState role="status" object="mailbox">
            <EmptyStateTitle>{t("services.empty")}</EmptyStateTitle>
            <EmptyStateActions>
              <Button onClick={toOverview}>{t("action.backToOverview")}</Button>
            </EmptyStateActions>
          </EmptyState>
        )}
      </PageBody>
    </main>
  );
}
