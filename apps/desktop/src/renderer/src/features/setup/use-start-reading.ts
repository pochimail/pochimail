import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { AppSettings } from "#shared/settings.ts";
import { startScans } from "./start-scans.ts";

export type Phase = "saving" | "reading";

export function useStartReading(
  capabilities: AppSettings["capabilities"],
  onPhase: (phase: Phase | null) => void,
) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const started = useRef(new Set<string>());
  const inFlight = useRef(false);

  const start = useMutation({
    mutationFn: async () => {
      onPhase("saving");
      await client.call("settings.update", { capabilities });
      const accounts = await client.call("accounts.list");
      onPhase("reading");
      await startScans(client, accounts, started.current, (error) =>
        logFailure("scan.start", error),
      );
    },
    onSettled: () => {
      inFlight.current = false;
      onPhase(null);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings() });
      await navigate({ to: "/overview", replace: true });
    },
  });

  return {
    isPending: start.isPending,
    isError: start.isError,
    run: () => {
      if (inFlight.current) return;
      inFlight.current = true;
      start.mutate();
    },
  };
}
