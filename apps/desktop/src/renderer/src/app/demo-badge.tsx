import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { appStateQuery } from "#renderer/lib/query/account-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

/** Says the app runs on demo data: in the middle of the title bar, clear of the window buttons. */
export function DemoBadge() {
  const t = useT();
  const { data } = useQuery(appStateQuery(useWorkerClient()));
  if (data?.demo !== true) return null;
  return (
    <aside
      aria-label={t("app.demo")}
      data-slot="demo-badge"
      className="pointer-events-none fixed top-[calc((env(titlebar-area-height,2.25rem)-1.25rem)/2)] left-1/2 z-50 h-5 -translate-x-1/2 rounded-full bg-pick-soft px-2 text-caption leading-5 font-medium text-pick-ink"
    >
      {t("app.demo")}
    </aside>
  );
}
