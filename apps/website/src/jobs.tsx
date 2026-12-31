import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { KindIcon } from "@pochimail/ui/components/kind-icon";
import { SpaceBar } from "@pochimail/ui/components/space-bar";
import { t as app } from "@pochimail/ui/i18n/format.ts";
import type { MessageKey, UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { ActivityObject } from "@pochimail/ui/illustrations/activity-objects";
import { ObjectIcon } from "@pochimail/ui/illustrations/object-icon";
import type { ReactNode } from "react";
import { t } from "./i18n.ts";
import { JOBS, type Job } from "./scenes.tsx";

type CardProps = { readonly locale: UserLocale };

const number = (locale: UserLocale, value: number) => value.toLocaleString(locale);

const Cursor = () => (
  <svg className="cursor" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M5 3l14 9-6.2 1.2L9.5 19z" />
  </svg>
);

const WAITING = [
  { group: "waiting.group.older", rows: [{ domain: "lumen.example", days: 9 }] },
  {
    group: "waiting.group.week",
    rows: [
      { domain: "cedar.example", days: 4 },
      { domain: "moreau.example", days: 2 },
    ],
  },
] as const;

/* more than the card has room for: the sidebar screen lists the rest */
const WAITING_TOTAL = 5;

const BAR = [
  { id: "archive", pattern: "archive", value: 2830 },
  { id: "unsubscribe", pattern: "unsubscribe", value: 312 },
  { id: "trash", pattern: "trash", value: 1960 },
  { id: "call", pattern: "call", value: 1400 },
] as const;

const BAR_TOTAL = BAR.reduce((sum, part) => sum + part.value, 0);

const MOVES = [
  { icon: "archive", key: "card.move.archive" },
  { icon: "unsub", key: "card.move.unsubscribe" },
  { icon: "trash", key: "card.move.trash" },
] as const;

const KINDS = [
  { kind: "invoice", count: 128 },
  { kind: "payslip", count: 24 },
  { kind: "contract", count: 12 },
] as const;

const CONNECTIONS = [
  { kind: "accounts", icon: "key", count: 20 },
  { kind: "subscriptions", icon: "calendar", count: 3 },
  { kind: "orders", icon: "parcel", count: 6 },
] as const;

const LOG = [
  { name: "archive", title: "activity.tile.archive", count: "card.log.archived" },
  { name: "trash", title: "activity.tile.trash", count: "card.log.trashed" },
  /* An unsubscribe can't be undone, and its row says so instead of a count. */
  { name: "unsubscribe", title: "activity.tile.unsubscribe", count: undefined },
] as const;

const CARDS: Readonly<Record<Job, (props: CardProps) => ReactNode>> = {
  overview: ({ locale }) => (
    <>
      <p className="glance">
        <b>{WAITING_TOTAL}</b>
        {app("overview.glance.waiting", { count: WAITING_TOTAL }, { locale })}
      </p>
      {/* the first group holds the longest wait: the tour brings it in */}
      {WAITING.map(({ group, rows }, age) => (
        <div key={group} className="ages">
          <small>{app(group, undefined, { locale })}</small>
          <ul>
            {rows.map((row) => (
              <li key={row.domain} className={age === 0 ? "line late" : "line"}>
                <strong>{row.domain}</strong>
                <em>{app("waiting.age.days", { count: row.days }, { locale })}</em>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="plan">
        <Icon name="clock" />
        <span>{app("overview.deadlines.title", { count: 3 }, { locale })}</span>
        <Icon name="chev" />
      </p>
    </>
  ),
  cleanup: ({ locale }) => (
    <>
      <SpaceBar
        size="sm"
        total={BAR_TOTAL}
        segments={BAR.map((part) => ({
          ...part,
          label: app(`cleanup.bar.${part.id}`, undefined, { locale }),
          valueLabel: number(locale, part.value),
        }))}
      >
        {app("cleanup.bar.summary", undefined, { locale })}
      </SpaceBar>
      <ul className="moves">
        {MOVES.map((move) => (
          <li key={move.key}>
            <Icon name={move.icon} />
            {t(locale, move.key)}
          </li>
        ))}
      </ul>
      <div className="act">
        <Button asChild>
          <span className="go">{t(locale, "card.archive.button")}</span>
        </Button>
        <p className="dark toast">
          <span>{t(locale, "card.archive.done")}</span>
          <Button asChild variant="secondary" size="sm">
            <span>{app("action.undo", undefined, { locale })}</span>
          </Button>
        </p>
      </div>
      <Cursor />
    </>
  ),
  documents: ({ locale }) => (
    <>
      <ul className="kinds">
        {KINDS.map(({ kind, count }, i) => (
          <li key={kind} className={i === 0 ? "kind picked" : "kind"}>
            <KindIcon kind={kind} className="kind-art" />
            <span>{app(`documents.kind.${kind}`, undefined, { locale })}</span>
            <b>{number(locale, count)}</b>
          </li>
        ))}
      </ul>
      <ul>
        <li className="line">
          <strong>gas.example</strong>
          <Button asChild variant="secondary" size="sm">
            <span className="swap save">
              <span className="before">{app("documents.row.save", undefined, { locale })}</span>
              <span className="after">{app("documents.row.saved", undefined, { locale })}</span>
            </span>
          </Button>
        </li>
        <li className="line">
          <strong>water.example</strong>
          <em>{app("documents.row.saved", undefined, { locale })}</em>
        </li>
      </ul>
      <Cursor />
    </>
  ),
  connections: ({ locale }) => (
    <ul className="stack">
      {CONNECTIONS.map(({ kind, icon, count }, i) => (
        <li key={kind} className={i === 0 ? "kind picked" : "kind"}>
          <ObjectIcon name={icon} className="kind-art" />
          <span>{app(`connections.kind.${kind}`, undefined, { locale })}</span>
          <b>{number(locale, count)}</b>
        </li>
      ))}
    </ul>
  ),
  activity: ({ locale }) => (
    <>
      <small className="day">{t(locale, "card.day")}</small>
      <ul>
        {LOG.map((row) => (
          <li key={row.name} className="entry">
            <ActivityObject name={row.name} className="entry-art" />
            <span>
              <strong>{app(row.title, undefined, { locale })}</strong>
              <small>
                {row.count === undefined
                  ? app("activity.cantUndo", undefined, { locale })
                  : t(locale, row.count)}
              </small>
            </span>
            {row.count !== undefined && (
              <Button asChild variant="secondary" size="sm">
                <span className={`swap undo-${row.name}`}>
                  <span className="before">{app("action.undo", undefined, { locale })}</span>
                  <span className="after">{app("activity.undone", undefined, { locale })}</span>
                </span>
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Cursor />
    </>
  ),
};

/* Each card is a screen of the app: its name in the sidebar and its room's colour. */
const SCREEN = {
  overview: { room: "overview", title: "overview.title" },
  cleanup: { room: "cleanup", title: "nav.cleanUp" },
  documents: { room: "documents", title: "documents.title" },
  connections: { room: "linked", title: "connections.title" },
  activity: { room: "activity", title: "activity.title" },
} as const satisfies Record<Job, { room: string; title: MessageKey }>;

/* What each drawing and card shows, said in words; the card itself is a picture of the app. */
export function Jobs({ locale }: CardProps) {
  const title = (job: Job) => app(SCREEN[job].title, undefined, { locale });
  return (
    <section className="jobs-section" aria-label={t(locale, "home.jobs")}>
      <div className="jobs">
        {JOBS.map((job) => {
          const Card = CARDS[job];
          return (
            <article key={job} className="job" data-job={job} data-u={SCREEN[job].room}>
              <h2>
                <button type="button">{title(job)}</button>
              </h2>
              <p className="sr-only">{t(locale, `home.scene.${job}`)}</p>
              <div className="card" aria-hidden="true">
                <Card locale={locale} />
              </div>
            </article>
          );
        })}
      </div>
      <div className="dots">
        {JOBS.map((job) => (
          <button key={job} type="button" tabIndex={-1} data-go={job} aria-label={title(job)} />
        ))}
      </div>
    </section>
  );
}
