import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { invalidateAfterCleanup, PLAN_KEY } from "./query/review-queries.ts";
import { useWorkerClient } from "./worker-context.tsx";

export type UndoCounts = Pick<OutputOf<"cleanup.undo">, "failed" | "irreversible" | "notApplied">;

/** Undoes the batches of one move, and counts what could not be put back. */
export function useUndoBatches() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: PLAN_KEY,
    mutationFn: async (batchIds: readonly string[]) => {
      const counts: UndoCounts = { failed: 0, irreversible: 0, notApplied: 0 };
      for (const batchId of batchIds) {
        const answer = await client.call("cleanup.undo", { batchId });
        counts.failed += answer.failed;
        counts.irreversible += answer.irreversible;
        counts.notApplied += answer.notApplied;
      }
      return counts;
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: () => invalidateAfterCleanup(queryClient),
  });
}
