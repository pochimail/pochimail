import { Icon, type IconName } from "@pochimail/ui/components/icon";
import { ScanProgress, ScanProgressPaused } from "@pochimail/ui/components/scan-progress";
import { ScanStatusAction, ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import { SidebarLayoutContext } from "@pochimail/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@pochimail/ui/components/tooltip";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { useContext, useEffect } from "react";
import { isMacDesktop } from "#renderer/lib/platform.ts";
import type { ScanLineAction } from "#renderer/lib/scan-line-view.ts";
import { readWords } from "#renderer/lib/scan-words.ts";
import { useReadingAccounts } from "#renderer/lib/use-reading-accounts.ts";
import { useScanLine } from "#renderer/lib/use-scan-line.ts";

const ACTIONS: Record<
  ScanLineAction,
  {
    icon: IconName;
    label: MessageKey;
    hinted: boolean;
    inline: boolean;
  }
> = {
  scan: { icon: "refresh", label: "scan.line.checkNow", hinted: true, inline: false },
  rescan: { icon: "refresh", label: "scan.line.checkAgain", hinted: true, inline: false },
  retry: { icon: "refresh", label: "scan.line.retry", hinted: true, inline: false },
  pause: { icon: "pause", label: "scan.line.pause", hinted: false, inline: true },
  resume: { icon: "play", label: "scan.line.resume", hinted: false, inline: true },
  reconnect: { icon: "key", label: "scan.line.reconnect", hinted: false, inline: false },
};

function ScanAction({
  action,
  hint,
  pending,
  onRun,
}: {
  action: ScanLineAction;
  hint: string;
  pending: boolean;
  onRun: () => void;
}) {
  const t = useT();
  const { icon, label, hinted, inline } = ACTIONS[action];
  return inline ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <ScanStatusAction disabled={pending} onClick={onRun}>
          <Icon name={icon} />
          <span className="sr-only">{t(label)}</span>
        </ScanStatusAction>
      </TooltipTrigger>
      <TooltipContent side="top">{t(label)}</TooltipContent>
    </Tooltip>
  ) : (
    <ScanStatusAction
      variant="secondary"
      shortcut={hinted ? hint : undefined}
      disabled={pending}
      onClick={onRun}
      className="@min-desktop:w-full"
    >
      <Icon name={icon} />
      <span className="@max-desktop:sr-only">{t(label)}</span>
    </ScanStatusAction>
  );
}

export function ScanFooter({ accountIds }: { accountIds: readonly string[] }) {
  const t = useT();
  const line = useScanLine(accountIds);
  const hint = isMacDesktop() ? "⌘R" : "Ctrl+R";
  const rail = useContext(SidebarLayoutContext) !== "full";

  const { canStart, start: startScan } = line;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "r" || event.shiftKey || event.altKey) return;
      if (!(isMacDesktop() ? event.metaKey : event.ctrlKey)) return;
      event.preventDefault();
      if (canStart) startScan();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canStart, startScan]);

  const { view, words, scan } = line;
  const { action, count } = view;
  const left = Math.max(
    0,
    ...(useReadingAccounts() ?? [])
      .filter((entry) => accountIds.includes(entry.accountId))
      .map((entry) => entry.minutesLeft ?? 0),
  );
  const value = scan.total === null ? undefined : scan.percent;
  const Bar = scan.paused ? ScanProgressPaused : ScanProgress;

  return (
    <ScanStatusLine
      status={view.status}
      {...(rail ? { title: words } : {})}
      count={
        count === null
          ? undefined
          : [
              readWords(count, t),
              ...(left > 0 ? [t("readDepth.left", { minutes: left })] : []),
            ].join(t("list.separator"))
      }
      progress={count === null ? null : <Bar value={value}>{words}</Bar>}
      action={
        action === null ? null : (
          <ScanAction action={action} hint={hint} pending={line.pending} onRun={line.act} />
        )
      }
    >
      {words}
    </ScanStatusLine>
  );
}
