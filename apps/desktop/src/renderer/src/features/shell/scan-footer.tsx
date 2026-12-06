import { ScanProgress, ScanProgressPaused } from "@pochimail/ui/components/scan-progress";
import { ScanStatusAction, ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import { SidebarLayoutContext } from "@pochimail/ui/components/sidebar";
import { toast } from "@pochimail/ui/components/sonner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@pochimail/ui/components/tooltip";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRoundIcon, PauseIcon, PlayIcon, RefreshCwIcon, RotateCcwIcon } from "lucide-react";
import { type ComponentType, useContext, useEffect } from "react";
import { useNeedsReauth, useReconnect } from "#renderer/lib/needs-reauth.tsx";
import { isMacDesktop } from "#renderer/lib/platform.ts";
import { clearScanFailure, useScanFailure } from "#renderer/lib/scan-failure.ts";
import { type ScanLineAction, scanLineView } from "#renderer/lib/scan-line-view.ts";
import { useLiveScanAccountIds, useScanStatus } from "#renderer/lib/scan-status.tsx";
import { readWords, scanWords } from "#renderer/lib/scan-words.ts";
import { useNow } from "#renderer/lib/use-now.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

/** `hinted` actions start a scan, so they show its shortcut; `inline` ones sit beside the words as a glyph, the others take the row below. */
const ACTIONS: Record<
  ScanLineAction,
  {
    icon: ComponentType<{ className?: string }>;
    label: MessageKey;
    hinted: boolean;
    inline: boolean;
  }
> = {
  scan: { icon: RefreshCwIcon, label: "scan.line.checkNow", hinted: true, inline: false },
  rescan: { icon: RefreshCwIcon, label: "scan.line.checkAgain", hinted: true, inline: false },
  retry: { icon: RotateCcwIcon, label: "scan.line.retry", hinted: true, inline: false },
  pause: { icon: PauseIcon, label: "scan.line.pause", hinted: false, inline: true },
  resume: { icon: PlayIcon, label: "scan.line.resume", hinted: false, inline: true },
  reconnect: { icon: KeyRoundIcon, label: "scan.line.reconnect", hinted: false, inline: false },
};

/** One button with its glyph; its words show in the full sidebar unless it is inline, where a tooltip says them, and are always read by assistive tech. */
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
  const { icon: Icon, label, hinted, inline } = ACTIONS[action];
  return inline ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <ScanStatusAction disabled={pending} onClick={onRun}>
          <Icon className="size-4" />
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
      <Icon className="size-4" />
      <span className="@max-desktop:sr-only">{t(label)}</span>
    </ScanStatusAction>
  );
}

/**
 * The sidebar's one scan control: what the scan is doing, and the one thing to do about it. It shows the selected
 * accounts plus any account with a live scan, and Pause or Resume acts on what it shows. ⌘R (Ctrl+R elsewhere) starts
 * the selected accounts whenever none of them is scanning, even while the line shows another account's scan.
 */
export function ScanFooter({ accountIds }: { accountIds: readonly string[] }) {
  const t = useT();
  const locale = useLocale();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const live = useLiveScanAccountIds();
  const scan = useScanStatus([...new Set([...accountIds, ...live])]);
  const selectedScanning = useScanStatus(accountIds).active;
  const failure = useScanFailure();
  const now = useNow();
  const hint = isMacDesktop() ? "⌘R" : "Ctrl+R";
  const failed = () => toast.error(t("scan.line.actionFailed"));

  const start = useMutation({
    mutationFn: () => {
      clearScanFailure(accountIds);
      return Promise.all(accountIds.map((accountId) => client.call("scan.start", { accountId })));
    },
    onError: failed,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["scan", "status"] }),
  });
  const pause = useMutation({ mutationFn: scan.pause, onError: failed });
  const resume = useMutation({ mutationFn: scan.resume, onError: failed });
  const reconnect = useReconnect();
  const needsReauth = useNeedsReauth();
  const lost = needsReauth.find((entry) => accountIds.includes(entry.accountId));
  const signIn = useMutation({
    mutationFn: async () => {
      if (lost !== undefined) await reconnect(lost.accountId);
    },
  });
  const rail = useContext(SidebarLayoutContext) !== "full";

  const canStart = accountIds.length > 0 && !start.isPending && !selectedScanning;
  const startScan = start.mutate;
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

  const view = scanLineView({
    scan,
    failure,
    now,
    canStart: accountIds.length > 0,
    canReconnect: lost !== undefined,
  });
  const words = scanWords(view.words, now, locale, t);
  const run = { scan: start, rescan: start, retry: start, pause, resume, reconnect: signIn };
  const { action, count } = view;
  const value = scan.total === null ? undefined : scan.percent;
  const Bar = scan.paused ? ScanProgressPaused : ScanProgress;

  return (
    <ScanStatusLine
      status={view.status}
      {...(rail ? { title: words } : {})}
      count={count === null ? undefined : readWords(count, t)}
      progress={count === null ? null : <Bar value={value}>{words}</Bar>}
      action={
        action === null ? null : (
          <ScanAction
            action={action}
            hint={hint}
            pending={run[action].isPending}
            onRun={() => run[action].mutate()}
          />
        )
      }
    >
      {words}
    </ScanStatusLine>
  );
}
