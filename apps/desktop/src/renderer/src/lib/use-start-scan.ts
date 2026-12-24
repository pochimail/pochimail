import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "./log-failure.ts";
import { queryRoots } from "./query/keys.ts";
import { clearScanFailure } from "./scan-failure.ts";
import { useWorkerClient } from "./worker-context.tsx";

export const CHECK_KEY = ["mail.check"] as const;

export const useChecking = (): boolean => useIsMutating({ mutationKey: CHECK_KEY }) > 0;

export function useStartScan(accountIds: readonly string[]) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: CHECK_KEY,
    mutationFn: () => {
      clearScanFailure(accountIds);
      return Promise.all(accountIds.map((accountId) => client.call("scan.start", { accountId })));
    },
    onError: (error) => {
      logFailure("scan.start", error);
      toast.error(t("scan.line.actionFailed"));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }),
  });
}
