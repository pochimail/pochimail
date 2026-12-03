import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { MOTION, transition } from "@pochimail/ui/lib/motion";
import { cn } from "@pochimail/ui/lib/utils";
import { useScanStatus } from "../../lib/scan-status.tsx";

const INDETERMINATE_WIDTH = 40;

/**
 * A hairline at the top of the app: it overlays the shell, so appearing or disappearing never moves the page.
 * The number comes only from live worker jobs and progress events; no timer runs when nothing is syncing.
 * While no total is known it is a steady pulsing stub, never a percentage that reads 0.
 */
export function SyncProgress({ accountIds }: { readonly accountIds: readonly string[] }) {
  const t = useT();
  const { active, percent, total } = useScanStatus(accountIds);
  if (!active) return null;

  const pct = Math.round(Math.min(100, Math.max(0, percent)));
  return (
    <div
      data-slot="sync-progress"
      role="progressbar"
      aria-label={t("sync.progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={total === null ? undefined : pct}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 bg-muted"
    >
      <div
        className={cn("h-full bg-primary", total === null && "motion-safe:animate-pulse")}
        style={{
          width: `${total === null ? INDETERMINATE_WIDTH : pct}%`,
          transition: transition({ property: "width", ms: MOTION.progressMs }),
        }}
      />
    </div>
  );
}
