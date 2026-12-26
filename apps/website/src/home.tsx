import type { PageContext } from "./context.ts";
import { Download } from "./download.tsx";
import { t } from "./i18n.ts";
import { Jobs } from "./jobs.tsx";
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
        </div>
        <button type="button" className="pause">
          <span className="when-playing">{t(locale, "home.pause")}</span>
          <span className="when-stopped">{t(locale, "home.play")}</span>
        </button>
        <Tour />
      </Wall>
      <Jobs locale={locale} />
    </Shell>
  );
}
