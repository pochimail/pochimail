import { toast } from "@pochimail/ui/components/sonner";
import { useLocale, useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation } from "@tanstack/react-query";
import { useNeedsReauth, useReconnect } from "./needs-reauth.tsx";
import { useScanFailure } from "./scan-failure.ts";
import { scanLineView } from "./scan-line-view.ts";
import { useLiveScanAccountIds, useScanStatus } from "./scan-status.tsx";
import { scanWords } from "./scan-words.ts";
import { useNow } from "./use-now.ts";
import { useChecking, useStartScan } from "./use-start-scan.ts";
import { useWhatsNew } from "./whats-new-context.tsx";

export function useScanLine(accountIds: readonly string[]) {
  const t = useT();
  const locale = useLocale();
  const live = useLiveScanAccountIds();
  const scan = useScanStatus([...new Set([...accountIds, ...live])]);
  const selectedScanning = useScanStatus(accountIds).active;
  const failure = useScanFailure();
  const checking = useChecking();
  const now = useNow();
  const { news } = useWhatsNew();
  const failed = () => toast.error(t("scan.line.actionFailed"));

  const start = useStartScan(accountIds);
  const pause = useMutation({ mutationFn: scan.pause, onError: failed });
  const resume = useMutation({ mutationFn: scan.resume, onError: failed });
  const reconnect = useReconnect();
  const lost = useNeedsReauth().find((entry) => accountIds.includes(entry.accountId));
  const signIn = useMutation({
    mutationFn: async () => {
      if (lost !== undefined) await reconnect(lost.accountId);
    },
  });

  const view = scanLineView({
    scan,
    failure,
    checking,
    now,
    fresh: news?.total ?? 0,
    canStart: accountIds.length > 0,
    canReconnect: lost !== undefined,
  });
  const run = { scan: start, rescan: start, retry: start, pause, resume, reconnect: signIn };
  const { action } = view;

  return {
    scan,
    view,
    words: scanWords(view.words, now, locale, t),
    stopped: view.status === "error" || view.status === "offline",
    canStart: accountIds.length > 0 && !start.isPending && !selectedScanning,
    start: start.mutate,
    retrying: start.isPending,
    pending: action !== null && run[action].isPending,
    act: () => {
      if (action !== null) run[action].mutate();
    },
  };
}
