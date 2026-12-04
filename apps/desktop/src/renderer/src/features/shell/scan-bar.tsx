import { ScanProgress } from "@pochimail/ui/components/scan-progress";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useScanStatus } from "../../lib/scan-status.tsx";

/** The scan's progress along the top edge of every screen. It overlays the shell, so it appearing or going never moves the page; determinate once a total is known. */
export function ScanBar({ accountIds }: { readonly accountIds: readonly string[] }) {
  const t = useT();
  const { active, total, percent } = useScanStatus(accountIds);
  if (!active) return null;
  return (
    <ScanProgress
      value={total === null ? undefined : percent}
      className="pointer-events-none fixed inset-x-0 top-0 z-50"
    >
      {t("sync.progress")}
    </ScanProgress>
  );
}
