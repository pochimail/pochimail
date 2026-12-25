import { Skeleton } from "@pochimail/ui/components/skeleton";
import type { T } from "@pochimail/ui/i18n/i18n-provider.tsx";

const ROWS = ["first", "second", "third"] as const;

export function OverviewLoading({ t }: { readonly t: T }) {
  return (
    <div role="status" aria-label={t("overview.loading")} className="flex flex-col gap-6.5">
      <Skeleton className="h-19 rounded-none" />
      <div className="grid items-start gap-x-10 gap-y-6.5 @tablet:grid-cols-[minmax(0,1fr)_--spacing(90)]">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-1/3" />
          {ROWS.map((row) => (
            <Skeleton key={row} className="h-15" />
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-1/2" />
          {ROWS.map((row) => (
            <Skeleton key={row} className="h-11" />
          ))}
        </div>
      </div>
    </div>
  );
}
