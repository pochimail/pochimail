import { Button } from "@pochimail/ui/components/button";
import { Mascot } from "@pochimail/ui/components/mascot";
import type { PageContext } from "./context.ts";
import { t } from "./i18n.ts";
import { Rich } from "./rich.tsx";
import { Shell } from "./shell.tsx";
import { pagePath } from "./site.ts";

const PROMISES = [1, 2, 3, 4, 5] as const;

export function Home({ ctx }: { readonly ctx: PageContext }) {
  const { locale } = ctx;
  const privacyUrl = pagePath(locale, "privacy");
  return (
    <Shell
      ctx={ctx}
      title={t(locale, "meta.home.title")}
      description={t(locale, "meta.home.description")}
    >
      <div className="grid items-center gap-8 py-8 md:grid-cols-[1fr_auto]">
        <div>
          <h1 className="font-display text-display font-medium leading-heading tracking-title">
            Pochimail
          </h1>
          <p className="mt-4 text-section">{t(locale, "home.lead")}</p>
          <p className="mt-4">
            <Rich text={t(locale, "home.promiseLine")} />
          </p>
        </div>
        <div>
          <Mascot
            pose="default"
            size="lg"
            alt={t(locale, "home.mascotAlt")}
            className="dark:hidden"
          />
          <Mascot
            pose="night"
            size="lg"
            alt={t(locale, "home.mascotAlt")}
            className="hidden dark:block"
          />
        </div>
      </div>

      <section
        aria-labelledby="promise"
        className="mt-8 rounded-xl border border-border bg-card p-6 text-card-foreground"
      >
        <h2 id="promise" className="font-display text-title-sm font-medium leading-heading">
          {t(locale, "home.promise.title")}
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          {PROMISES.map((n) => (
            <li key={n}>
              <Rich text={t(locale, `home.promise.${n}`)} />
            </li>
          ))}
        </ul>
        <p className="mt-4">
          <Rich text={t(locale, "home.promise.details", { privacyUrl })} />
        </p>
      </section>

      <section
        aria-labelledby="about"
        className="mt-6 rounded-xl border border-border bg-card p-6 text-card-foreground"
      >
        <h2 id="about" className="font-display text-title-sm font-medium leading-heading">
          {t(locale, "home.about.title")}
        </h2>
        <p className="mt-4">{t(locale, "home.about.body")}</p>
        <ul className="mt-4 flex flex-wrap gap-3">
          <li>
            <Button asChild>
              <a href={`${ctx.repositoryUrl}/releases`}>{t(locale, "home.about.releases")}</a>
            </Button>
          </li>
          <li>
            <Button asChild variant="secondary">
              <a href={ctx.repositoryUrl}>{t(locale, "home.about.source")}</a>
            </Button>
          </li>
          <li>
            <Button asChild variant="secondary">
              <a href={privacyUrl}>{t(locale, "home.about.privacy")}</a>
            </Button>
          </li>
        </ul>
      </section>
    </Shell>
  );
}
