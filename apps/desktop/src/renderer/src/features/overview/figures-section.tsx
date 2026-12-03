import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { SECTION_TITLE_CLASS } from "../../lib/screen-heading.tsx";
import { sizeLabel } from "../../lib/size-label.ts";
import type { OverviewData } from "./overview-figures.ts";
import { overviewFigures } from "./overview-figures.ts";

/** What Pochi did so far (#114): a ledger of cumulative action figures, last on the page. */
export function FiguresSection({
  data,
  t,
  locale,
}: {
  readonly data: OverviewData;
  readonly t: T;
  readonly locale: UserLocale;
}) {
  const figures = overviewFigures(data);
  if (figures.length === 0) return null;
  return (
    <section aria-labelledby="done-title" className="flex flex-col gap-2">
      <h2 id="done-title" className={SECTION_TITLE_CLASS}>
        {t("overview.done.title")}
      </h2>
      <dl className="m-0 flex flex-col divide-y">
        {figures.map((figure) => (
          <div key={figure.labelKey} className="flex items-baseline gap-4 py-3">
            <dt className="text-body text-muted-foreground">
              {figure.sizeBytes === undefined
                ? t(figure.labelKey)
                : t("storageBar.legendItem", {
                    label: t(figure.labelKey),
                    size: sizeLabel(figure.sizeBytes, t),
                  })}
            </dt>
            <dd className="order-first min-w-16 shrink-0 font-display text-title-sm font-title tabular-nums">
              {figure.count.toLocaleString(locale)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
