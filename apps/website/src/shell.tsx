import favicon from "@pochimail/ui/assets/mascot/pochi-default.png";
import { Button } from "@pochimail/ui/components/button";
import { cn } from "@pochimail/ui/lib/utils";
import type { ReactNode } from "react";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";
import { LANGUAGE_NAMES, pagePath, USER_LOCALES } from "./site.ts";

/** The tokens switch to dark with a `.dark` class; the site follows the system. Runs before first paint, no network. */
const DARK_CLASS = `const m=matchMedia("(prefers-color-scheme: dark)");const f=()=>document.documentElement.classList.toggle("dark",m.matches);f();m.addEventListener("change",f);`;

const linkClass = "underline underline-offset-4 hover:text-muted-foreground";

function Header({ ctx }: { readonly ctx: PageContext }) {
  const { locale, page } = ctx;
  const nav = [
    { label: t(locale, "nav.releases"), href: `${ctx.repositoryUrl}/releases`, current: false },
    { label: t(locale, "nav.source"), href: ctx.repositoryUrl, current: false },
    {
      label: t(locale, "nav.privacy"),
      href: pagePath(locale, "privacy"),
      current: page === "privacy",
    },
  ];
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-6">
      <a
        className="font-display text-section font-semibold no-underline"
        href={pagePath(locale, "home")}
      >
        Pochimail
      </a>
      <nav aria-label={t(locale, "nav.main")}>
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-ui">
          {nav.map((item) => (
            <li key={item.label}>
              <a
                className={cn(linkClass, item.current && "text-muted-foreground")}
                href={item.href}
                aria-current={item.current ? "page" : undefined}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label={t(locale, "nav.language")} className="w-full">
        <ul className="flex gap-4 text-caption text-muted-foreground">
          {USER_LOCALES.map((code) => (
            <li key={code}>
              <a
                className={cn(linkClass, code === locale && "text-foreground")}
                href={pagePath(code, page)}
                hrefLang={code}
                lang={code}
                aria-current={code === locale ? "true" : undefined}
              >
                {LANGUAGE_NAMES[code]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

/** The document: head, skip link, header, main, footer. Pages fill `children`. */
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
  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <title>{title}</title>
        <meta name="description" content={description} />
        {USER_LOCALES.map((code) => (
          <link key={code} rel="alternate" hrefLang={code} href={pagePath(code, page)} />
        ))}
        <link rel="icon" href={favicon} type="image/png" />
        <script dangerouslySetInnerHTML={{ __html: DARK_CLASS }} />
        <link rel="stylesheet" href={ctx.cssHref} />
      </head>
      <body className="bg-background font-sans text-body leading-copy text-foreground">
        <Button
          asChild
          variant="secondary"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
        >
          <a href="#main">{t(locale, "nav.skip")}</a>
        </Button>
        <div className="mx-auto max-w-tablet px-4 pb-16">
          <Header ctx={ctx} />
          <main id="main">{children}</main>
          <footer className="mt-12 border-t border-border pt-6 text-caption text-muted-foreground">
            <p>{t(locale, page === "home" ? "footer.home" : "footer.privacy")}</p>
          </footer>
        </div>
      </body>
    </html>
  );
}
