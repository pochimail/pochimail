import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { holdSenderFill } from "#renderer/lib/sender-fill.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import {
  type Decision,
  rowKey,
  type SectionPlan,
  type SectionRow,
  stepsOf,
} from "./section-plan.ts";

export interface PlanOutcome {
  readonly moved: number;
  readonly unsubscribed: number;
  readonly kept: number;
  readonly left: number;
  readonly batchIds: readonly string[];
  readonly done: readonly string[];
  readonly failed: boolean;
}

type Kind = Exclude<Decision, "keep">;
type Tally = {
  moved: number;
  unsubscribed: number;
  kept: number;
  left: number;
  batchIds: string[];
  done: string[];
  stopped: boolean;
};

function planRunner(client: RpcClient, type: CleanupType, onMoved: (emails: number) => void) {
  const batchId = `batch_${crypto.randomUUID()}`;
  const tally: Tally = {
    moved: 0,
    unsubscribed: 0,
    kept: 0,
    left: 0,
    batchIds: [],
    done: [],
    stopped: false,
  };
  const apply = async (
    accountId: string,
    kind: Kind,
    messageIds: string[],
    includeProtected = false,
  ) => {
    const answer = await client.call("cleanup.apply", {
      accountId,
      kind,
      messageIds,
      batchId,
      confirmed: true,
      ...(includeProtected ? { includeProtected: true as const } : {}),
    });
    tally.left += answer.refused + answer.failed;
    if (kind === "unsubscribe") tally.unsubscribed += answer.applied;
    else {
      tally.moved += answer.applied + answer.queued;
      onMoved(answer.applied + answer.queued);
      if (answer.applied > 0 && !tally.batchIds.includes(answer.batchId))
        tally.batchIds.push(answer.batchId);
    }
    return answer;
  };
  const drain = async (
    accountId: string,
    kind: "archive" | "trash",
    next: () => Promise<{ messageIds: string[]; more: boolean }>,
    includeProtected = false,
  ) => {
    for (;;) {
      const { messageIds, more } = await next();
      if (messageIds.length === 0) return;
      const answer = await apply(accountId, kind, messageIds, includeProtected);
      if (answer.queued > 0) tally.stopped = true;
      if (!more || tally.stopped || answer.applied === 0) return;
    }
  };
  const unsubscribe = async (accountId: string, rows: readonly SectionRow[]) => {
    const ids = rows.filter((row) => row.canUnsubscribe && !row.kept).map((row) => row.messageId);
    if (ids.length > 0) await apply(accountId, "unsubscribe", ids);
  };
  const sureSenders = async (accountId: string, except: readonly string[]) => {
    const rows: SectionRow[] = [];
    let cursor: string | undefined;
    do {
      const page = await client.call("review.senders", {
        accountIds: [accountId],
        type,
        confidence: "sure",
        ...(cursor === undefined ? {} : { cursor }),
      });
      rows.push(...page.items.filter((row) => !except.includes(row.senderKey)));
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);
    return rows;
  };
  return {
    tally,
    async bulk(accountId: string, decision: Decision, except: string[]) {
      if (decision === "keep") return;
      if (decision === "unsubscribe")
        await unsubscribe(accountId, await sureSenders(accountId, except));
      const kind = decision === "trash" ? "trash" : "archive";
      await drain(accountId, kind, () =>
        client.call("review.senderMessages", { accountId, type, confidence: "sure", except }),
      );
    },
    async single(row: SectionRow, decision: Decision) {
      if (decision === "keep") {
        tally.kept += (
          await client.call("cleanup.keep", {
            accountId: row.accountId,
            messageIds: [row.messageId],
          })
        ).kept;
        tally.done.push(rowKey(row));
        return;
      }
      if (decision === "unsubscribe") await unsubscribe(row.accountId, [row]);
      const everything = row.confidence === "protected";
      await drain(
        row.accountId,
        decision === "trash" ? "trash" : "archive",
        () =>
          client.call("review.senderMessages", {
            accountId: row.accountId,
            type,
            senderKeys: [row.senderKey],
            ...(everything ? {} : { actionableOnly: true as const }),
          }),
        everything,
      );
      tally.done.push(rowKey(row));
    },
  };
}

export function useSectionActions(type: CleanupType, accountIds: readonly string[]) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const [moved, setMoved] = useState(0);
  const refresh = () => {
    for (const root of ["review", "mailbox", "overview", "activity"])
      void queryClient.invalidateQueries({ queryKey: [root] });
  };

  const apply = useMutation({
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
      } catch {
        failed = true;
      } finally {
        release();
      }
      const { tally } = runner;
      const rest = Math.max(0, planned - tally.moved - tally.left);
      return { ...tally, left: tally.left + (tally.stopped || failed ? rest : 0), failed };
    },
    onSuccess: (outcome) => {
      if (outcome.failed) toast.error(t("review.failed"));
    },
    onSettled: refresh,
  });

  const undo = useMutation({
    mutationFn: async (batchIds: readonly string[]) => {
      for (const batchId of batchIds) await client.call("cleanup.undo", { batchId });
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  return { apply, undo, moved };
}
