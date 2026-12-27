import logoDark from "@pochimail/ui/assets/brand/logo-dark.svg";
import logoLight from "@pochimail/ui/assets/brand/logo-light.svg";
import touchIcon from "@pochimail/ui/assets/brand/web/apple-touch-icon.png";
import favicon from "@pochimail/ui/assets/brand/web/favicon.svg";
import { Icon } from "@pochimail/ui/components/icon";
import type { ReactNode } from "react";
import type { PageContext } from "./context.ts";
import { headScript } from "./head.ts";
import { t } from "./i18n.ts";
import { Languages } from "./languages.tsx";
import { Paint } from "./scenes.tsx";
import { BASE_PATH, type Page, pagePath, USER_LOCALES } from "./site.ts";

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
      <div className="menus">
        <nav aria-label={t(locale, "nav.main")} className="links">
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
        <Languages ctx={ctx} />
      </div>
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
        <link rel="icon" href={favicon} type="image/svg+xml" />
        <link rel="apple-touch-icon" href={touchIcon} />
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
          <a className="underline" href={`${ctx.repositoryUrl}/blob/main/docs/code-signing.md`}>
            {t(locale, "nav.codeSigning")}
          </a>
        </footer>
      </body>
    </html>
  );
}
