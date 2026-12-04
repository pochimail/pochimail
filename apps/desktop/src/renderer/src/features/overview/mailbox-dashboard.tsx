import { GrowthLine } from "@pochimail/ui/components/growth-line";
import { SpaceBar, type SpaceSegment } from "@pochimail/ui/components/space-bar";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { cn } from "@pochimail/ui/lib/utils";
import { SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { sizeLabel } from "../../lib/size-label.ts";
import {
  type AccountRow,
  type GrowthView,
  growthView,
  type MailboxData,
  mailboxFigures,
  monthlyPace,
  typeRows,
} from "./mailbox-view.ts";
import { monthLabel } from "./month-label.ts";
import type { OverviewData } from "./overview-state.ts";
import { TypeRows } from "./type-rows.tsx";

type DashboardProps = {
  readonly overview: OverviewData;
  readonly mailbox: MailboxData;
  readonly accounts: readonly AccountRow[];
  readonly t: T;
  readonly locale: UserLocale;
};

function Figure({ value, children, pick }: { value: string; children: string; pick?: boolean }) {
  return (
    <div className="flex min-w-32 flex-col gap-0.5">
      <dt className="text-ui text-muted-foreground">{children}</dt>
      <dd
        className={cn(
          "order-first m-0 font-display text-figure leading-none font-title tracking-title tabular-nums",
          pick && "text-pick-ink",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function GrowthSection({
  growth,
  pace,
  t,
  locale,
}: {
  readonly growth: GrowthView;
  readonly pace: number;
  readonly t: T;
  readonly locale: UserLocale;
}) {
  if (growth.kind === "none") return null;
  return (
    <section aria-labelledby="growth-title" className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h2 id="growth-title" className={SECTION_TITLE_CLASS}>
          {t("overview.mailbox.growth.title")}
        </h2>
        {pace > 0 && (
          <p className="m-0 text-ui text-muted-foreground">
            {t("overview.mailbox.growth.pace", { count: pace })}
          </p>
        )}
      </div>
      {growth.kind === "line" ? (
        <GrowthLine
          data={growth.points.map((point) => ({
            id: point.month,
            label: monthLabel(point.month, locale),
            value: point.value,
            valueLabel: t("overview.email.count", { count: point.value }),
          }))}
        >
          {t("overview.mailbox.growth.summary")}
        </GrowthLine>
      ) : (
        <p className="m-0 text-body text-muted-foreground">
          {t(
            growth.kind === "young"
              ? "overview.mailbox.growth.young"
              : "overview.mailbox.growth.flat",
          )}
        </p>
      )}
    </section>
  );
}

/** The dashboard: figures, growth, space and one row per type. Every figure is a count from the worker. */
export function MailboxDashboard({ overview, mailbox, accounts, t, locale }: DashboardProps) {
  const figures = mailboxFigures(overview);
  const growth = growthView(mailbox);
  const pace = monthlyPace(mailbox);
  const stays = Math.max(0, figures.size - figures.canGoSize);
  const spaceSegments: SpaceSegment[] = [
    {
      id: "stays",
      label: t("overview.mailbox.space.stays"),
      value: stays,
      valueLabel: sizeLabel(stays, t),
      pattern: "solid",
    },
    {
      id: "can-go",
      label: t("overview.mailbox.space.canGo"),
      value: figures.canGoSize,
      valueLabel: sizeLabel(figures.canGoSize, t),
      pattern: "hatched",
    },
  ];
  return (
    <div className="flex flex-col gap-8">
      <dl className="m-0 flex flex-wrap gap-x-10 gap-y-5">
        <Figure value={figures.emails.toLocaleString(locale)}>
          {t("overview.mailbox.emails", { count: figures.emails })}
        </Figure>
        {figures.size > 0 && (
          <Figure value={sizeLabel(figures.size, t)}>{t("overview.mailbox.size")}</Figure>
        )}
        {figures.canGoEmails > 0 && (
          <Figure pick value={figures.canGoEmails.toLocaleString(locale)}>
            {figures.canGoSize > 0
              ? t("overview.mailbox.canGoSize", { size: sizeLabel(figures.canGoSize, t) })
              : t("overview.mailbox.canGo")}
          </Figure>
        )}
        {figures.waiting > 0 && (
          <Figure value={figures.waiting.toLocaleString(locale)}>
            {t("overview.mailbox.waiting", { count: figures.waiting })}
          </Figure>
        )}
      </dl>
      <div className="grid gap-x-12 gap-y-8 @desktop:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <GrowthSection growth={growth} pace={pace} t={t} locale={locale} />
        {figures.size > 0 && (
          <section aria-labelledby="space-title" className="flex min-w-0 flex-col gap-3">
            <h2 id="space-title" className={SECTION_TITLE_CLASS}>
              {t("overview.mailbox.space.title")}
            </h2>
            <SpaceBar
              total={figures.size}
              segments={spaceSegments.filter((segment) => segment.value > 0)}
            >
              {t("overview.mailbox.space.summary")}
            </SpaceBar>
            {accounts.length > 1 && (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {accounts.map((account) => (
                  <li key={account.id} className="flex min-w-0 flex-col text-ui">
                    <span className="min-w-0 truncate text-muted-foreground">{account.name}</span>
                    <span className="font-medium tabular-nums">
                      {account.size > 0
                        ? t("overview.mailbox.space.account", {
                            count: account.emails,
                            size: sizeLabel(account.size, t),
                          })
                        : t("overview.email.count", { count: account.emails })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
      <TypeRows rows={typeRows(mailbox, overview)} t={t} locale={locale} />
    </div>
  );
}
