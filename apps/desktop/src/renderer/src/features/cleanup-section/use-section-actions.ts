import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { type PlanOutcome, planRunner } from "#renderer/lib/plan-runner.ts";
import { invalidateAfterCleanup, PLAN_KEY } from "#renderer/lib/query/review-queries.ts";
import { holdSenderFill } from "#renderer/lib/sender-fill.ts";
import { useUndoBatches } from "#renderer/lib/use-undo-batches.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { type SectionPlan, stepsOf } from "./section-plan.ts";

/** A move of the whole plan, or its Undo. Its progress and result live in the panel. */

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

  const undo = useUndoBatches();

  return { apply, undo, moved };
}

export type SectionActions = ReturnType<typeof useSectionActions>;
