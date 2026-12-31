import type { EmailType } from "@pochimail/classification/model/email-type";
import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { invalidateAfterCleanup, MOVE_KEY } from "#renderer/lib/query/review-queries.ts";
import { holdSenderFill } from "#renderer/lib/sender-fill.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { SectionRow } from "./section-plan.ts";

type Moved = { accountId: string; type: EmailType; messageIds: string[] };

export function useSenderActions(type: EmailType, onLeft: (row: SectionRow) => void) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const refresh = () => invalidateAfterCleanup(queryClient);
  const moveBack = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: async ({ row, was }: { row: SectionRow; was: readonly Moved[] }) => {
      onLeft(row);
      for (const group of was) await client.call("cleanup.retype", group);
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });
  const move = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: async ({ row, to }: { row: SectionRow; to: EmailType }) => {
      const was: Moved[] = [];
      let moved = 0;
      let failed = false;
      const release = holdSenderFill(client, queryClient);
      try {
        for (;;) {
          const { messageIds, more } = await client.call("review.senderMessages", {
            accountId: row.accountId,
            type,
            senderKeys: [row.senderKey],
          });
          if (messageIds.length === 0) break;
          const answer = await client.call("cleanup.retype", {
            accountId: row.accountId,
            type: to,
            messageIds,
          });
          moved += answer.moved;
          for (const group of answer.previous) was.push({ accountId: row.accountId, ...group });
          if (answer.moved === 0 || !more) break;
        }
      } catch (error) {
        logFailure("cleanup.retype", error);
        failed = true;
      } finally {
        release();
      }
      return { row, moved, was, failed };
    },
    onSuccess: ({ row, moved, was, failed }) => {
      if (moved > 0 && !failed) onLeft(row);
      const undo = () => moveBack.mutate({ row, was });
      if (moved > 0 && failed)
        undoToast(`${t("review.done.move", { count: moved })} ${t("review.failed")}`, undo);
      else if (moved > 0) undoToast(t("review.done.move", { count: moved }), undo);
      else toast(t(failed ? "review.failed" : "section.sender.none"));
    },
    onSettled: refresh,
  });

  const unlabel = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: async (batchIds: readonly string[]) => {
      for (const batchId of batchIds) await client.call("cleanup.undo", { batchId });
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });
  const label = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: async ({ row, name }: { row: SectionRow; name: string }) => {
      const { messageIds } = await client.call("review.senderMessages", {
        accountId: row.accountId,
        type,
        senderKeys: [row.senderKey],
      });
      if (messageIds.length === 0)
        return { applied: 0, queued: 0, batchIds: [], folders: undefined };
      const answer = await client.call("cleanup.apply", {
        accountId: row.accountId,
        kind: "label",
        label: name,
        messageIds,
        confirmed: true,
      });
      return {
        applied: answer.applied,
        queued: answer.queued,
        batchIds: answer.applied > 0 ? [answer.batchId] : [],
        folders: answer.folders,
      };
    },
    onSuccess: ({ applied, queued, batchIds, folders }) => {
      // Not asked yet: the dialog takes it from here.
      if (folders === "ask") return;
      if (folders === "off") toast(t("section.sender.labelOff"));
      else if (queued > 0) toast(t("section.sender.queued", { count: queued }));
      else if (applied === 0) toast(t("section.sender.none"));
      else undoToast(t("review.done.label", { count: applied }), () => unlabel.mutate(batchIds));
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  const unkeep = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: async ({ row }: { row: SectionRow; name: string }) => {
      await client.call("cleanup.unkeep", { accountId: row.accountId, senderKey: row.senderKey });
      onLeft(row);
    },
    onSuccess: (_, { name }) => toast(t("section.panel.unkept", { name })),
    onError: (error) => {
      logFailure("cleanup.unkeep", error);
      toast.error(t("review.failed"));
    },
    onSettled: refresh,
  });
  return { move, label, unkeep };
}
