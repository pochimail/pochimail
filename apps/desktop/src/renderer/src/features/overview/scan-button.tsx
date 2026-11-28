import { Button } from "@pochimail/ui/components/button";
import { StatusStrip } from "@pochimail/ui/components/status-strip";
import { type T, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { ScanLineIcon } from "lucide-react";
import type { ScanStatus } from "../../lib/scan-status.tsx";

const scanStatusLine = (scan: ScanStatus, t: T): string => {
  if (scan.paused) return t("overview.scan.paused");
  if (scan.processed === 0) return t("overview.scan.starting");
  if (scan.total === null) return t("overview.scan.progressNoTotal", { processed: scan.processed });
  return t("overview.scan.progress", { processed: scan.processed, total: scan.total });
};

/** Scan, the main action of the app: primary in the Overview header; while one runs it says so and cannot be started twice. */
export function ScanButton({ running, onScan }: { running: boolean; onScan: () => void }) {
  const t = useT();
  return (
    <Button size="lg" disabled={running} onClick={onScan}>
      <ScanLineIcon
        aria-hidden="true"
        className={running ? "motion-safe:animate-pulse" : undefined}
      />
      {running ? t("overview.scan.running") : t("overview.scan.action")}
    </Button>
  );
}

/** The live scan under the heading: privacy line, progress, the latest status and the one way to pause or resume. */
export function ScanProgress({ scan, device }: { scan: ScanStatus; device: string }) {
  const t = useT();
  return (
    <StatusStrip
      progress={scan.percent}
      headline={t("overview.sorting", { device })}
      status={scanStatusLine(scan, t)}
    >
      <Button variant="secondary" size="sm" onClick={scan.paused ? scan.resume : scan.pause}>
        {scan.paused ? t("overview.resume") : t("overview.pause")}
      </Button>
    </StatusStrip>
  );
}
