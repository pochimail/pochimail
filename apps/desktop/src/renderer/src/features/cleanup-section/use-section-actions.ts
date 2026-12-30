import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { invalidateAfterCleanup, MOVE_KEY } from "#renderer/lib/query/review-queries.ts";
import { holdSenderFill } from "#renderer/lib/sender-fill.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { type PlanOutcome, planRunner } from "./plan-runner.ts";
import { type SectionPlan, stepsOf } from "./section-plan.ts";

/** A move of the whole plan, or its Undo. Its progress and result live in the panel. */
export const PLAN_KEY = [...MOVE_KEY, "plan"] as const;

export type UndoCounts = Pick<OutputOf<"cleanup.undo">, "failed" | "irreversible" | "notApplied">;

export function useSectionActions(type: CleanupType, accountIds: readonly string[]) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const [moved, setMoved] = useState(0);
  const refresh = () => invalidateAfterCleanup(queryClient);

  const apply = useMutation({
    mutationKey: PLAN_KEY,
    mutationFn: async ({
      plan,
      planned,
    }: {
      plan: SectionPlan;
      planned: number;
    }): Promise<PlanOutcome> => {
      setMoved(0);
      const runner = planRunner(client, type, (emails) => setMoved((done) => done + emails));
      const steps = stepsOf(plan, type);
      const { bulk } = steps;
      let failed = false;
      const release = holdSenderFill(client, queryClient);
      try {
        if (bulk !== null)
          for (const accountId of accountIds)
            await runner.bulk(accountId, bulk, steps.except.get(accountId) ?? []);
        for (const { row, decision } of steps.single) await runner.single(row, decision);
      } catch (error) {
        logFailure("cleanup.apply", error);
        failed = true;
      } finally {
        release();
      }
      const { tally } = runner;
      const rest = Math.max(0, planned - tally.moved - tally.waiting - tally.left);
      return { ...tally, left: tally.left + (tally.stopped || failed ? rest : 0), failed };
    },
    onSuccess: (outcome) => {
      if (outcome.failed) toast.error(t("review.failed"));
    },
    onSettled: refresh,
  });

  const undo = useMutation({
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
    onSettled: refresh,
  });

  return { apply, undo, moved };
}
