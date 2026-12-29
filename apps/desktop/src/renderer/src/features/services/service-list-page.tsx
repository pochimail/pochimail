import type { ServiceLevel } from "@pochimail/cleanup/policies/service-level";
import { SERVICE_FILTERS, type ServiceFilter } from "@pochimail/cleanup/use-cases/list-services";
import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { Icon } from "@pochimail/ui/components/icon";
import { Monogram } from "@pochimail/ui/components/monogram";
import { SegmentedRadioGroup, SegmentedRadioItem } from "@pochimail/ui/components/radio-group";
import { Skeleton } from "@pochimail/ui/components/skeleton";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { cn, ROW_ACTION } from "@pochimail/ui/lib/utils";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { EmptyCategoryState } from "#renderer/lib/empty-category-state.tsx";
import { carryAccount } from "#renderer/lib/nav-search.ts";
import { serviceListQuery } from "#renderer/lib/query/overview-queries.ts";
import { readingWords } from "#renderer/lib/reading-copy.ts";
import { PAGE_TITLE_CLASS } from "#renderer/lib/screen-heading.tsx";
import { useReading } from "#renderer/lib/use-cleanup-moves.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useSenderNames } from "#renderer/lib/use-sender-names.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { documentCounts, type Service, ServiceSheet } from "./service-sheet.tsx";
import { StatusMenu } from "./status-menu.tsx";
import { useServiceChoice } from "./use-service-choice.ts";
import { shownYears, YearsStrip } from "./years-strip.tsx";

const DOCUMENTS_SHOWN = 2;
// Silent for this many calendar years.
const QUIET_AFTER = 2;

const COLUMNS =
  "grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-4 @tablet:grid-cols-[2rem_auto_minmax(6rem,1fr)_13.5rem_11rem]";
const ROWS = "col-span-full grid grid-cols-subgrid";
const ROW = `${ROWS} items-center px-2`;
const WIDE_ONLY = "hidden @tablet:block";

function rhythmOf(service: Service, thisYear: number, t: T): readonly string[] {
  const last = new Date(service.lastReceivedAt).getUTCFullYear();
  if (thisYear - last >= QUIET_AFTER) return [t("services.quietSince", { year: String(last) })];
  return service.onceAYear ? [t("services.onceAYear")] : [];
}

function reasonOf(service: Service, thisYear: number, t: T): string {
  const documents = documentCounts(service, t).slice(0, DOCUMENTS_SHOWN);
  const sent =
    documents.length > 0 ? documents : [t("review.row.emails", { count: service.emails })];
  const chosen = service.moved ? [t("services.why.chosen")] : [];
  return [...chosen, ...sent, ...rhythmOf(service, thisYear, t)].join(t("list.separator"));
}

function ServiceRows({
  level,
  services,
  choose,
}: {
  readonly level: ServiceLevel;
  readonly services: readonly Service[];
  readonly choose: ReturnType<typeof useServiceChoice>;
}) {
  const t = useT();
  const now = useNow();
  const years = shownYears(now);
  const { nameOf, settled } = useSenderNames(services);
  const [openDomain, setOpenDomain] = useState<string | null>(null);
  const opened = services.find((service) => service.domain === openDomain);
  return (
    <div className={COLUMNS}>
      <div aria-hidden className={`${ROW} hidden border-y py-1.5 @tablet:grid`}>
        <span />
        <span />
        <span />
        <span className="flex justify-between text-caption text-muted-foreground tabular-nums">
          <span>{years[0]}</span>
          <span>{years.at(-1)}</span>
        </span>
        <span />
      </div>
      <ul className={cn(ROWS, "m-0 list-none divide-y border-t p-0 @tablet:border-t-0")}>
        {services.map((service) => {
          const name = nameOf(service.accountId, service.messageId);
          const title = name ?? (settled ? service.domain : undefined);
          const reason = reasonOf(service, new Date(now).getUTCFullYear(), t);
          return (
            <li key={service.domain} className={cn(ROW, "relative min-h-15 py-2 hover:bg-accent")}>
              <Monogram issuer={name ?? service.domain} />
              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={title ?? service.domain}
                  onClick={() => setOpenDomain(service.domain)}
                  className={cn("h-5 min-w-0 text-left text-ui font-semibold", ROW_ACTION)}
                >
                  <span className="block truncate">{title}</span>
                </button>
                {(service.pinned || title !== service.domain) && (
                  <span
                    className="truncate text-caption text-muted-foreground"
                    title={service.domain}
                  >
                    {[
                      ...(service.pinned ? [t("services.pinned")] : []),
                      ...(title === service.domain ? [] : [service.domain]),
                    ].join(t("list.separator"))}
                  </span>
                )}
              </div>
              <span
                className={`${WIDE_ONLY} truncate text-caption text-muted-foreground`}
                title={reason}
              >
                {reason}
              </span>
              <div className={WIDE_ONLY}>
                <YearsStrip years={service.years} shown={years} />
              </div>
              <StatusMenu
                status={service.status}
                name={title ?? service.domain}
                className="relative z-10 justify-self-end"
                onChoose={(change, said) => choose(service.domain, change, said)}
              />
            </li>
          );
        })}
      </ul>
      {opened !== undefined && (
        <ServiceSheet
          level={level}
          service={opened}
          name={nameOf(opened.accountId, opened.messageId) ?? opened.domain}
          onClose={() => setOpenDomain(null)}
          onChoose={(change, said) => {
            setOpenDomain(null);
            choose(opened.domain, change, said);
          }}
        />
      )}
    </div>
  );
}

function Loading() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      {["a", "b", "c", "d", "e", "f", "g", "h"].map((row) => (
        <Skeleton key={row} className="h-13" />
      ))}
    </div>
  );
}

function StatusFilter({ show }: { readonly show: ServiceFilter }) {
  const t = useT();
  const navigate = useNavigate();
  return (
    <SegmentedRadioGroup
      value={show}
      aria-label={t("services.filter.label")}
      className="flex-wrap"
      onValueChange={(value) => {
        const status = SERVICE_FILTERS.find((each) => each === value);
        void navigate({ to: ".", search: (prev) => ({ ...prev, status }), replace: true });
      }}
    >
      {SERVICE_FILTERS.map((each) => (
        <SegmentedRadioItem key={each} value={each}>
          {each === "all" || each === "none"
            ? t(`services.filter.${each}`)
            : t(`services.status.${each}`)}
        </SegmentedRadioItem>
      ))}
    </SegmentedRadioGroup>
  );
}

export function ServiceListPage({
  level,
  show,
}: {
  readonly level: ServiceLevel;
  readonly show: ServiceFilter;
}) {
  const t = useT();
  const navigate = useNavigate();
  const client = useWorkerClient();
  const { accountIds, selected, loaded } = useSelectedAccounts();
  const { reading } = useReading(accountIds);
  const choose = useServiceChoice();
  const noAccount = loaded && accountIds.length === 0;
  const pages = useInfiniteQuery({
    ...serviceListQuery(client, level, show, selected ?? undefined),
    enabled: loaded && !noAccount,
  });
  const total = pages.data?.pages[0]?.total;
  const services = pages.data?.pages.flatMap((page) => page.services) ?? [];
  const note = [
    total === undefined || total === 0 ? "" : t("services.count", { count: total }),
    reading === null ? "" : readingWords(reading, t).title,
  ]
    .filter((part) => part !== "")
    .join(t("list.separator"));
  const toServices = () => void navigate({ to: "/services", search: carryAccount });
  return (
    <main className="@container mx-auto flex w-full max-w-page flex-col gap-5 px-8 pt-8 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col items-start gap-1">
          <Link
            to="/services"
            search={carryAccount}
            className="flex min-h-8 items-center gap-1 rounded-md text-caption text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon name="chev" className="size-3.5 rotate-180" />
            {t("services.title")}
          </Link>
          <h1 className={PAGE_TITLE_CLASS}>{t(`services.level.${level}`)}</h1>
          <p aria-live="polite" className="m-0 min-h-5 text-ui text-muted-foreground">
            {note}
          </p>
        </div>
        {!noAccount && <StatusFilter show={show} />}
      </header>
      {noAccount && <EmptyCategoryState onAction={() => void navigate({ to: "/overview" })} />}
      {!noAccount && pages.isPending && <Loading />}
      {pages.isError && (
        <EmptyState role="alert" object="pigeonholes">
          <EmptyStateTitle>{t("services.error")}</EmptyStateTitle>
          <EmptyStateActions>
            <Button onClick={() => void pages.refetch()}>{t("overview.retry")}</Button>
          </EmptyStateActions>
        </EmptyState>
      )}
      {services.length > 0 && <ServiceRows level={level} services={services} choose={choose} />}
      {total === 0 && reading === null && show !== "all" && (
        <EmptyState role="status" object="mailbox">
          <EmptyStateTitle>{t("services.filter.empty")}</EmptyStateTitle>
          <EmptyStateActions>
            <Button
              onClick={() =>
                void navigate({
                  to: ".",
                  search: (prev) => ({ ...prev, status: undefined }),
                  replace: true,
                })
              }
            >
              {t("services.filter.showAll")}
            </Button>
          </EmptyStateActions>
        </EmptyState>
      )}
      {total === 0 && reading === null && show === "all" && (
        <EmptyState role="status" object="mailbox">
          <EmptyStateTitle>{t("services.group.empty")}</EmptyStateTitle>
          <EmptyStateActions>
            <Button onClick={toServices}>{t("services.group.back")}</Button>
          </EmptyStateActions>
        </EmptyState>
      )}
      {pages.hasNextPage && (
        <Button
          variant="secondary"
          className="self-start"
          disabled={pages.isFetchingNextPage}
          onClick={() => void pages.fetchNextPage()}
        >
          {t("review.list.more")}
        </Button>
      )}
    </main>
  );
}
