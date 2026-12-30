import type { PageContext } from "./context.ts";
import { Download } from "./download.tsx";
import { Features } from "./features.tsx";
import { t } from "./i18n.ts";
import { Jobs } from "./jobs.tsx";
import { Providers } from "./providers.tsx";
import { Tour, Wall } from "./scenes.tsx";
import { Shell } from "./shell.tsx";

export function Home({ ctx }: { readonly ctx: PageContext }) {
  const { locale } = ctx;
  return (
    <Shell
      ctx={ctx}
      title={t(locale, "meta.home.title")}
      description={t(locale, "meta.home.description")}
    >
      <Wall>
        <div className="hero">
          <h1>{t(locale, "home.title")}</h1>
          <p>{t(locale, "home.lead")}</p>
          <Download ctx={ctx} />
          <Providers locale={locale} />
        </div>
        <Tour />
      </Wall>
      <Jobs locale={locale} />
      <Features locale={locale} />
    </Shell>
  );
}
