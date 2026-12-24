import { Button } from "@pochimail/ui/components/button";
import { SidebarLayoutContext } from "@pochimail/ui/components/sidebar";
import { StatusLine } from "@pochimail/ui/components/status-strip";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useContext } from "react";
import { useScanLine } from "#renderer/lib/use-scan-line.ts";

export function ScanNotice({ accountIds }: { accountIds: readonly string[] }) {
  const t = useT();
  const line = useScanLine(accountIds);
  const rail = useContext(SidebarLayoutContext) !== "full";
  if (!rail || !(line.stopped || line.retrying)) return null;
  const { action } = line.view;
  return (
    <StatusLine className="mx-5 my-3">
      <span className="min-w-0 flex-1 break-words">{line.words}</span>
      {action !== null && (
        <Button variant="ghost" disabled={line.pending} onClick={line.act}>
          {t(action === "reconnect" ? "scan.line.reconnect" : "scan.line.retry")}
        </Button>
      )}
    </StatusLine>
  );
}
