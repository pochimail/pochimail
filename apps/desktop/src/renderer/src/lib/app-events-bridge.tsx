import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { RpcClient } from "#shared/ipc/client.ts";
import { recordAccountEvent, seedNeedsReauth } from "./needs-reauth.tsx";
import { useOptimisticRegistry } from "./optimistic-context.tsx";
import { dropAccountQueries } from "./query/account-queries.ts";
import { queryKeys } from "./query/keys.ts";
import { subscribeAppEvents } from "./query/worker-events.ts";
import { clearScanFailure, recordScanFailure } from "./scan-failure.ts";
import { resumeScansAfterOffline } from "./scan-resume.ts";
import { fillSenders } from "./sender-fill.ts";

/** Keeps the global app.events subscription active so optimistic mutations reconcile without polling. */
export function AppEventsBridge({ client }: { client: RpcClient }) {
  const registry = useOptimisticRegistry();
  const queryClient = useQueryClient();
  useEffect(() => {
    // The worker says Online only after something it retried has settled; the window knows as soon as the network is back.
    const resume = () =>
      void resumeScansAfterOffline(client).then(() =>
        queryClient.invalidateQueries({ queryKey: ["scan", "status"] }),
      );
    const stop = subscribeAppEvents(
      client,
      registry,
      recordScanFailure,
      () => {
        void queryClient.invalidateQueries({ queryKey: ["mailbox"] });
        void queryClient.invalidateQueries({ queryKey: ["overview"] });
        void queryClient.invalidateQueries({ queryKey: ["activity"] });
      },
      () => void queryClient.invalidateQueries({ queryKey: ["scan", "status"] }),
      () => void queryClient.invalidateQueries({ queryKey: queryKeys.digest() }),
      (event) => {
        recordAccountEvent(queryClient, event);
        if (event.type === "AccountRemoved") dropAccountQueries(queryClient, event.accountId);
      },
      (finished) => {
        if (!finished) return;
        void queryClient.invalidateQueries({ queryKey: ["mailbox"] });
        void queryClient.invalidateQueries({ queryKey: ["overview"] });
      },
      resume,
      (accountId) => {
        clearScanFailure([accountId]);
        fillSenders(client, queryClient, accountId);
      },
    );
    window.addEventListener("online", resume);
    // Read after subscribing, so no event falls between the two.
    void seedNeedsReauth(queryClient, client);
    return () => {
      window.removeEventListener("online", resume);
      stop();
    };
  }, [client, registry, queryClient]);
  return null;
}
