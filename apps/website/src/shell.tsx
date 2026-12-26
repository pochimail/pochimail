import logoDark from "@pochimail/ui/assets/brand/logo-dark.svg";
import logoLight from "@pochimail/ui/assets/brand/logo-light.svg";
import { Icon } from "@pochimail/ui/components/icon";
import type { ReactNode } from "react";
import type { PageContext } from "./context.ts";
import { headScript } from "./head.ts";
import { t } from "./i18n.ts";
import { Paint } from "./scenes.tsx";
import { BASE_PATH, LANGUAGE_NAMES, type Page, pagePath, USER_LOCALES } from "./site.ts";

const alternatesOf = (page: Page) => ({
  en: pagePath("en", page),
  fr: pagePath("fr", page),
  ja: pagePath("ja", page),
});

function Header({ ctx }: { readonly ctx: PageContext }) {
  const { locale, page } = ctx;
  return (
    <header className="top">
      <Paint tone="wall" />
      <a className="logo" href={pagePath(locale, "home")}>
        <img className="dark:hidden" src={logoLight} alt="Pochimail" />
        <img className="hidden dark:block" src={logoDark} alt="Pochimail" />
      </a>
      <nav aria-label={t(locale, "nav.main")}>
        <a href={ctx.repositoryUrl}>GitHub</a>
        <a
          href={pagePath(locale, "privacy")}
          aria-current={page === "privacy" ? "page" : undefined}
        >
          {t(locale, "nav.privacy")}
        </a>
        <button type="button" data-theme-toggle aria-label={t(locale, "nav.theme")}>
          <Icon name="sun" className="hidden dark:block" />
          <Icon name="moon" className="dark:hidden" />
        </button>
      </nav>
      <nav aria-label={t(locale, "nav.language")} className="languages">
        {USER_LOCALES.map((code) => (
          <a
            key={code}
            href={`${pagePath(code, page)}?lang=${code}`}
            hrefLang={code}
            lang={code}
            aria-current={code === locale ? "true" : undefined}
          >
            {LANGUAGE_NAMES[code]}
          </a>
        ))}
      </nav>
    </header>
  );
}

export function Shell({
  ctx,
  title,
  description,
  children,
}: {
  readonly ctx: PageContext;
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
}) {
  const { locale, page } = ctx;
  const script = headScript({ base: BASE_PATH, locale, page, alternates: alternatesOf(page) });
  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <title>{title}</title>
        <meta name="description" content={description} />
        {page === "notFound" ? (
          <meta name="robots" content="noindex" />
        ) : (
          USER_LOCALES.map((code) => (
            <link key={code} rel="alternate" hrefLang={code} href={pagePath(code, page)} />
          ))
        )}
        <link rel="icon" href={`${BASE_PATH}favicon.svg`} type="image/svg+xml" />
        <script dangerouslySetInnerHTML={{ __html: script }} />
        <link rel="stylesheet" href={ctx.cssHref} />
        {page === "home" ? <script type="module" src={ctx.scriptHref} /> : null}
      </head>
      <body>
        <a className="skip" href="#main">
          {t(locale, "nav.skip")}
        </a>
        <Header ctx={ctx} />
        <main id="main">{children}</main>
        <footer>
          <p>{t(locale, "footer")}</p>
          {page === "home" ? (
            <button type="button" className="pause">
              <span className="when-playing">{t(locale, "home.pause")}</span>
              <span className="when-stopped">{t(locale, "home.play")}</span>
            </button>
          ) : null}
        </footer>
      </body>
    </html>
  );
}
