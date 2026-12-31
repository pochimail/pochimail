import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { RpcClient } from "#shared/ipc/client.ts";
import { logFailure } from "./log-failure.ts";
import { recordAccountEvent, seedNeedsReauth } from "./needs-reauth.tsx";
import { dropAccountQueries } from "./query/account-queries.ts";
import { queryKeys, queryRoots } from "./query/keys.ts";
import { invalidateAfterCleanup } from "./query/review-queries.ts";
import { subscribeAppEvents } from "./query/worker-events.ts";
import { clearScanFailure, recordScanFailure } from "./scan-failure.ts";
import { checkMailAtLaunch, resumeScansAfterOffline } from "./scan-resume.ts";
import { fillSenders } from "./sender-fill.ts";
import { CHECK_KEY } from "./use-start-scan.ts";

export function AppEventsBridge({ client }: { client: RpcClient }) {
  const queryClient = useQueryClient();
  const { mutate: checkAtLaunch } = useMutation({
    mutationKey: CHECK_KEY,
    mutationFn: () => checkMailAtLaunch(client),
    onError: (error) => logFailure("sync.now", error),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }),
  });
  useEffect(() => {
    const resume = () =>
      void resumeScansAfterOffline(client).then(() =>
        queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }),
      );
    const stop = subscribeAppEvents(client, {
      onScanFailed: (reason, accountId, resumeAt) =>
        recordScanFailure(reason, accountId, { resumeAt }),
      onMailboxChanged: () => invalidateAfterCleanup(queryClient),
      onScanEnded: () => void queryClient.invalidateQueries({ queryKey: queryRoots.scanStatus }),
      onDigestReady: () => void queryClient.invalidateQueries({ queryKey: queryKeys.digest() }),
      onAccountChanged: (event) => {
        recordAccountEvent(queryClient, event);
        if (event.type !== "NeedsReauth") clearScanFailure([event.accountId]);
        if (event.type === "AccountRemoved") dropAccountQueries(queryClient, event.accountId);
      },
      onSyncChanged: (finished) => {
        void queryClient.invalidateQueries({ queryKey: queryRoots.syncStatus });
        if (!finished) return;
        void queryClient.invalidateQueries({ queryKey: queryRoots.mailbox });
        void queryClient.invalidateQueries({ queryKey: queryRoots.review });
        void queryClient.invalidateQueries({ queryKey: queryRoots.overview });
      },
      onOnline: resume,
      onScanCompleted: (accountId) => {
        clearScanFailure([accountId]);
        fillSenders(client, queryClient, accountId);
      },
    });
    window.addEventListener("online", resume);
    void seedNeedsReauth(queryClient, client);
    checkAtLaunch();
    return () => {
      window.removeEventListener("online", resume);
      stop();
    };
  }, [client, queryClient, checkAtLaunch]);
  return null;
}
