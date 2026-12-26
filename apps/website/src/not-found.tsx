import { Button } from "@pochimail/ui/components/button";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";
import { Still, Wall } from "./scenes.tsx";
import { Shell } from "./shell.tsx";
import { pagePath } from "./site.ts";

export function NotFound({ ctx }: { readonly ctx: PageContext }) {
  const { locale } = ctx;
  return (
    <Shell
      ctx={ctx}
      title={t(locale, "meta.notFound.title")}
      description={t(locale, "notFound.body")}
    >
      <Wall>
        <div className="hero">
          <h1>{t(locale, "notFound.title")}</h1>
          <p>{t(locale, "notFound.body")}</p>
          <div className="get">
            <Button asChild size="lg" className="download">
              <a href={pagePath(locale, "home")}>{t(locale, "notFound.home")}</a>
            </Button>
          </div>
        </div>
        <Still job="unsubscribe" />
      </Wall>
    </Shell>
  );
}
