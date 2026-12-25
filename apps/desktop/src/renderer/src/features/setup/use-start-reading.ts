import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { startScans } from "./start-scans.ts";

export function useStartReading() {
  const client = useWorkerClient();
  const navigate = useNavigate();
  const started = useRef(new Set<string>());
  const inFlight = useRef(false);

  const start = useMutation({
    mutationFn: async () => {
      const accounts = await client.call("accounts.list");
      await startScans(client, accounts, started.current, (error) =>
        logFailure("scan.start", error),
      );
    },
    onSettled: () => {
      inFlight.current = false;
    },
    onSuccess: async () => {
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
