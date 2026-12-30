import { Button } from "@pochimail/ui/components/button";
import { Icon } from "@pochimail/ui/components/icon";
import { connectionsMessages } from "@pochimail/ui/i18n/connections-messages.ts";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { ReactNode } from "react";
import { t } from "./i18n.ts";
import { JOBS, type Job } from "./scenes.tsx";

type CardProps = { readonly locale: UserLocale };

const WAITING = [
  { domain: "lumen.example", mono: "LU", emails: "1", days: "9" },
  { domain: "cedar.example", mono: "CE", emails: "2", days: "2" },
  { domain: "example.com", mono: "EX", emails: "1", days: "1" },
] as const;

const ARCHIVE = [
  { domain: "alerts.example", count: "612" },
  { domain: "status.example", count: "498" },
  { domain: "builds.example", count: "344" },
] as const;

const NEWSLETTERS = ["weekly.example", "offers.example", "news.example"] as const;

const CONNECTIONS = [
  { domain: "forum.example", kind: "accounts" },
  { domain: "stream.example", kind: "subscriptions" },
  { domain: "shop.example", kind: "orders" },
] as const;

const Tick = () => (
  <i className="tick">
    <Icon name="check" />
  </i>
);

/* The app's button for each action: the approval, and the smaller ones on a row. */
const PRESS = {
  go: { variant: "primary", size: "default" },
  save: { variant: "secondary", size: "sm" },
  undo: { variant: "secondary", size: "sm" },
} as const;

function Press({
  kind,
  before,
  after,
}: {
  readonly kind: keyof typeof PRESS;
  readonly before: string;
  readonly after?: string;
}) {
  return (
    <Button asChild {...PRESS[kind]}>
      <span className={`press-button ${kind}`}>
        <span className="before">{before}</span>
        {after === undefined ? null : (
          <span className="after">
            <Icon name="check" />
            {after}
          </span>
        )}
      </span>
    </Button>
  );
}

const Cursor = () => (
  <svg className="cursor" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M5 3l14 9-6.2 1.2L9.5 19z" />
  </svg>
);

const CARDS: Readonly<Record<Job, (props: CardProps) => ReactNode>> = {
  waiting: ({ locale }) => (
    <ul className="rows">
      {WAITING.map((row, i) => (
        <li key={row.domain} className={i === 0 ? "row late" : "row"}>
          <b className="mono">{row.mono}</b>
          <span>
            <strong>{row.domain}</strong>
            <small>
              {t(locale, row.emails === "1" ? "card.email" : "card.emails", { n: row.emails })}
            </small>
          </span>
          <em>{t(locale, row.days === "1" ? "card.day" : "card.days", { n: row.days })}</em>
        </li>
      ))}
    </ul>
  ),
  cleanup: ({ locale }) => (
    <>
      <div className="move">
        <i className="tile">
          <Icon name="archive" />
        </i>
        <span>
          <strong>{t(locale, "card.archive.title")}</strong>
          <small>{t(locale, "card.archive.sub")}</small>
        </span>
      </div>
      <ul className="picks">
        {ARCHIVE.map((row) => (
          <li key={row.domain}>
            <Tick />
            {row.domain}
            <em>{row.count}</em>
          </li>
        ))}
      </ul>
      <small className="more">{t(locale, "card.archive.more")}</small>
      <Press
        kind="go"
        before={t(locale, "card.archive.button")}
        after={t(locale, "card.archived")}
      />
      <Cursor />
    </>
  ),
  unsubscribe: ({ locale }) => (
    <>
      <ul className="picks tall">
        {NEWSLETTERS.map((domain) => (
          <li key={domain}>
            <Tick />
            {domain}
            <em className="gone">{t(locale, "card.unsubscribed")}</em>
          </li>
        ))}
      </ul>
      <p className="warn">{t(locale, "card.unsubscribe.warn")}</p>
      <Press
        kind="go"
        before={t(locale, "card.unsubscribe.button")}
        after={t(locale, "card.unsubscribed")}
      />
      <Cursor />
    </>
  ),
  documents: ({ locale }) => (
    <>
      <ul className="rows">
        {(
          [
            ["Harbor Gas", "card.date.first"],
            ["Cedar Water", "card.date.second"],
          ] as const
        ).map(([issuer, date]) => (
          <li key={issuer} className="row">
            <b className="paper" />
            <span>
              <strong>{issuer}</strong>
              <small>{t(locale, "card.invoice", { date: t(locale, date) })}</small>
            </span>
            <Press kind="save" before={t(locale, "card.save")} after={t(locale, "card.saved")} />
          </li>
        ))}
      </ul>
      <p className="path">
        <Icon name="folder" />
        <span>{t(locale, "card.folder.root")}</span>
        <Icon name="chev" />
        <span>{t(locale, "card.folder.invoices")}</span>
      </p>
      <Cursor />
    </>
  ),
  undo: ({ locale }) => (
    <>
      <ul className="log">
        <li>
          <span>
            <strong className="before">{t(locale, "card.trashed")}</strong>
            <strong className="after">{t(locale, "card.restored")}</strong>
          </span>
          <Press kind="undo" before={t(locale, "card.undo")} after={t(locale, "card.undone")} />
        </li>
        <li>
          <span>
            <strong>{t(locale, "card.log.archived")}</strong>
          </span>
          <Press kind="undo" before={t(locale, "card.undo")} />
        </li>
      </ul>
      <p className="path">{t(locale, "card.undoNote")}</p>
      <Cursor />
    </>
  ),
  connections: ({ locale }) => (
    <ul className="rows">
      {CONNECTIONS.map((row, i) => (
        <li key={row.domain} className={i === 0 ? "row late" : "row"}>
          <span>
            <strong>{row.domain}</strong>
          </span>
          <em>{connectionsMessages[locale][`connections.kind.${row.kind}`].text}</em>
        </li>
      ))}
    </ul>
  ),
};

/* What each drawing and card shows, said in words; the card itself is a picture of the app. */
export function Jobs({ locale }: CardProps) {
  return (
    <section className="jobs-section" aria-label={t(locale, "home.jobs")}>
      <div className="jobs">
        {JOBS.map((job) => {
          const Card = CARDS[job];
          return (
            <article key={job} className="job" data-job={job}>
              <h2>
                <button type="button">{t(locale, `home.job.${job}`)}</button>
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
          <button
            key={job}
            type="button"
            tabIndex={-1}
            data-go={job}
            aria-label={t(locale, `home.job.${job}`)}
          />
        ))}
      </div>
    </section>
  );
}
