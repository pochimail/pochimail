import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "./log-failure.ts";
import { queryRoots } from "./query/keys.ts";
import { askAgain } from "./read-depth/closed-questions.ts";
import { clearScanFailure } from "./scan-failure.ts";
import { useReadingAccounts } from "./use-reading-accounts.ts";
import { useWorkerClient } from "./worker-context.tsx";

export const CHECK_KEY = ["mail.check"] as const;

export const useChecking = (): boolean => useIsMutating({ mutationKey: CHECK_KEY }) > 0;

export function useStartScan(accountIds: readonly string[]) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const reading = useReadingAccounts();
  return useMutation({
    mutationKey: CHECK_KEY,
    mutationFn: () => {
      clearScanFailure(accountIds);
      // An account not yet asked how far back is asked again, not read in full.
      const waiting = new Set(
        reading?.filter((entry) => entry.state === "waiting").map((entry) => entry.accountId),
      );
      askAgain(accountIds.filter((id) => waiting.has(id)));
      return Promise.all(
        accountIds
          .filter((id) => !waiting.has(id))
          .map((accountId) => client.call("scan.start", { accountId })),
      );
    },
    onError: (error) => {
      logFailure("scan.start", error);
      toast.error(t("scan.line.actionFailed"));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }),
  });
}
