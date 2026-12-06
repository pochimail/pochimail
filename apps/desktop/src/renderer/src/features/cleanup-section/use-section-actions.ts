import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CleanupType } from "#renderer/lib/cleanup-types.ts";
import { holdSenderFill } from "#renderer/lib/sender-fill.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import { type Decision, type SectionPlan, type SectionRow, stepsOf } from "./section-plan.ts";

/** What a confirmed plan did: shown in Pochi's sentence, with its Undo. */
export interface PlanOutcome {
  readonly moved: number;
  readonly unsubscribed: number;
  readonly kept: number;
  readonly left: number;
  /** The batches Undo takes back; an unsubscribe has none (ADR 0013). */
  readonly batchIds: readonly string[];
  /** A call failed part way: what was done stays done and undoable, the rest was not tried. */
  readonly failed: boolean;
}

type Kind = Exclude<Decision, "keep">;
type Tally = {
  moved: number;
  unsubscribed: number;
  kept: number;
  left: number;
  batchIds: string[];
  /** The provider was unreachable: the rest waits in the queue and is not asked for again. */
  stopped: boolean;
};

/** The calls of one plan over the worker, as one batch on every account; `onMoved` reports each call as it lands. */
function planRunner(client: RpcClient, type: CleanupType, onMoved: (emails: number) => void) {
  const batchId = `batch_${crypto.randomUUID()}`;
  const tally: Tally = {
    moved: 0,
    unsubscribed: 0,
    kept: 0,
    left: 0,
    batchIds: [],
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
  /**
   * Moves every batch the worker hands out until none is left. A batch that moves nothing ends it, so a refusal never
   * loops; so does a queued one (offline): queued mail is not handled yet, so the next batch would hand it out again.
   */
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
  /** One unsubscribe per sender, through its newest email (the request is read from that email's own headers). */
  const unsubscribe = async (accountId: string, rows: readonly SectionRow[]) => {
    const ids = rows.filter((row) => row.canUnsubscribe && !row.kept).map((row) => row.messageId);
    if (ids.length > 0) await apply(accountId, "unsubscribe", ids);
  };
  /** Every sure sender of the account but `except`, walked for their newest emails. */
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
    },
  };
}

/** Confirms a section's plan: the section's decision on every sure sender, then each sender decided by hand, with real progress and one Undo. */
export function useSectionActions(type: CleanupType, accountIds: readonly string[]) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const [moved, setMoved] = useState(0);
  const refresh = () => {
    for (const root of ["review", "mailbox", "overview", "activity"])
      void queryClient.invalidateQueries({ queryKey: [root] });
  };

  /** Runs the plan; a failure part way keeps what was done, so its Undo is still offered. `planned` is the emails the plan said it moves. */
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
      // The plan names senders by key: no fill may change a key until it ends, even if the section closes meanwhile.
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
