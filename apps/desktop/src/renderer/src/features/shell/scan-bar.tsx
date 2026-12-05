import { ScanProgress, ScanProgressPaused } from "@pochimail/ui/components/scan-progress";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useScanStatus } from "../../lib/scan-status.tsx";
import { scanWords } from "../../lib/scan-words.ts";
import { useNow } from "../../lib/use-now.ts";

/** The scan's progress along the top edge of every screen, named with the status line's own words. It overlays the shell, so it appearing or going never moves the page; determinate once a total is known, and a still line while paused. */
export function ScanBar({ accountIds }: { readonly accountIds: readonly string[] }) {
  const t = useT();
  const locale = useLocale();
  const now = useNow();
  const { active, paused, total, percent } = useScanStatus(accountIds);
  if (!active) return null;
  const value = total === null ? undefined : percent;
  const className = "pointer-events-none fixed inset-x-0 top-[env(titlebar-area-height,0px)] z-50";
  return paused ? (
    <ScanProgressPaused value={value} className={className}>
      {scanWords({ kind: "paused" }, now, locale, t)}
    </ScanProgressPaused>
  ) : (
    <ScanProgress value={value} className={className}>
      {scanWords({ kind: "reading" }, now, locale, t)}
    </ScanProgress>
  );
}
