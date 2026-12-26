import { Button } from "@pochimail/ui/components/button";
import {
  dropdownMenuChoiceClass,
  dropdownMenuContentClass,
} from "@pochimail/ui/components/dropdown-menu";
import { Icon } from "@pochimail/ui/components/icon";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";
import { LANGUAGE_NAMES, pagePath, USER_LOCALES } from "./site.ts";

/* The app's language dropdown, opened by the browser itself: the links are in the page. */
export function Languages({ ctx }: { readonly ctx: PageContext }) {
  const { locale, page } = ctx;
  return (
    <nav aria-label={t(locale, "nav.language")}>
      <details className="relative">
        <Button
          asChild
          variant="secondary"
          size="sm"
          className="cursor-pointer list-none border-0 bg-muted hover:bg-accent max-sm:w-7.5 max-sm:px-0 [&::-webkit-details-marker]:hidden"
        >
          <summary>
            <span className="sr-only">{t(locale, "nav.language")}</span>
            <Icon name="globe" className="sm:hidden" />
            <span className="max-sm:sr-only">{LANGUAGE_NAMES[locale]}</span>
            <Icon name="down" className="max-sm:hidden" />
          </summary>
        </Button>
        <ul className={`${dropdownMenuContentClass} absolute top-full right-0 mt-1`}>
          {USER_LOCALES.map((code) => (
            <li key={code}>
              <a
                className={`${dropdownMenuChoiceClass} hover:bg-accent`}
                href={`${pagePath(code, page)}?lang=${code}`}
                hrefLang={code}
                lang={code}
                aria-current={code === locale ? "true" : undefined}
              >
                {code === locale ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-3 size-2 rounded-full bg-current"
                  />
                ) : null}
                {LANGUAGE_NAMES[code]}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
