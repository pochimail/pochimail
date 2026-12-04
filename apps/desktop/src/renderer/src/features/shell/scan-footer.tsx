import { ScanStatusAction, ScanStatusLine } from "@pochimail/ui/components/scan-status-line";
import { toast } from "@pochimail/ui/components/sonner";
import { type T, useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import type { MessageKey } from "@pochimail/ui/i18n/messages.ts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PauseIcon, PlayIcon, RotateCcwIcon, ScanLineIcon } from "lucide-react";
import { type ComponentType, useEffect } from "react";
import { isMacDesktop } from "../../lib/platform.ts";
import { clearScanFailure, useScanFailure } from "../../lib/scan-failure.ts";
import { useScanStatus } from "../../lib/scan-status.tsx";
import { sinceLabel } from "../../lib/since-label.ts";
import { useNow } from "../../lib/use-now.ts";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import { type ScanLineAction, type ScanLineWords, scanLineView } from "./scan-line-view.ts";

const ACTIONS: Record<
  ScanLineAction,
  { icon: ComponentType<{ className?: string }>; label: MessageKey; hinted: boolean }
> = {
  scan: { icon: ScanLineIcon, label: "scan.line.scanNow", hinted: true },
  retry: { icon: RotateCcwIcon, label: "scan.line.retry", hinted: true },
  pause: { icon: PauseIcon, label: "scan.line.pause", hinted: false },
  resume: { icon: PlayIcon, label: "scan.line.resume", hinted: false },
};

/** One text button; in the icon rail only its glyph shows and the words are for assistive tech. */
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
  const { icon: Icon, label, hinted } = ACTIONS[action];
  return (
    <ScanStatusAction shortcut={hinted ? hint : undefined} disabled={pending} onClick={onRun}>
      <Icon className="size-4 @min-desktop:hidden" />
      <span className="@max-desktop:sr-only">{t(label)}</span>
    </ScanStatusAction>
  );
}

const wordsOf = (words: ScanLineWords, now: number, locale: string, t: T): string => {
  switch (words.kind) {
    case "never":
      return t("scan.line.never");
    case "checked":
      return t("scan.line.checked", { when: sinceLabel(words.at, now, locale, t) });
    case "done":
      return t("scan.line.done", { count: words.count });
    case "reading":
      return t("scan.line.reading");
    case "paused":
      return t("scan.line.paused");
    case "offline":
      return t("scan.line.offline");
    case "failed":
      return t(`scan.line.reason.${words.reason}`);
  }
};

/** The sidebar's one scan control: what the scan is doing, and the one thing to do about it. ⌘R (Ctrl R elsewhere) starts a scan from any screen. */
export function ScanFooter({ accountIds }: { accountIds: readonly string[] }) {
  const t = useT();
  const locale = useLocale();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const scan = useScanStatus(accountIds);
  const failure = useScanFailure();
  const now = useNow();
  const hint = isMacDesktop() ? "⌘R" : "Ctrl R";
  const failed = () => toast.error(t("scan.line.actionFailed"));

  const start = useMutation({
    mutationFn: () => {
      clearScanFailure();
      return Promise.all(accountIds.map((accountId) => client.call("scan.start", { accountId })));
    },
    onError: failed,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["scan", "status"] }),
  });
  const pause = useMutation({ mutationFn: scan.pause, onError: failed });
  const resume = useMutation({ mutationFn: scan.resume, onError: failed });

  const canStart = accountIds.length > 0 && !start.isPending && !scan.active;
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

  const view = scanLineView({ scan, failure, now, canStart: accountIds.length > 0 });
  const words = wordsOf(view.words, now, locale, t);
  const run = { scan: start, retry: start, pause, resume };
  const { action } = view;

  return (
    <ScanStatusLine
      status={view.status}
      title={words}
      percent={
        view.percent === null
          ? undefined
          : new Intl.NumberFormat(locale, { style: "percent" }).format(view.percent / 100)
      }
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
