import type { EmailType } from "@pochimail/classification/model/email-type";
import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWorkerClient } from "../../lib/worker-context.tsx";
import type { SectionRow } from "./section-plan.ts";

type Moved = { accountId: string; type: EmailType; messageIds: string[] };

/**
 * The quiet actions of one open sender, outside the plan: move its mail to another type, which teaches the sender
 * (#287), or add it to a topic. Each acts at once and offers Undo.
 */
export function useSenderActions(type: EmailType) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const refresh = () => {
    for (const root of ["review", "mailbox", "overview", "activity"])
      void queryClient.invalidateQueries({ queryKey: [root] });
  };
  /** The sender's mail of this type, a batch at a time while more is left: each batch leaves the type, so the next is new mail. */
  const idsOf = async (row: SectionRow, act: (ids: string[]) => Promise<number>) => {
    for (;;) {
      const { messageIds, more } = await client.call("review.senderMessages", {
        accountId: row.accountId,
        type,
        senderKeys: [row.senderKey],
      });
      if (messageIds.length === 0) return;
      if ((await act(messageIds)) === 0 || !more) return;
    }
  };

  const moveBack = useMutation({
    mutationFn: async (was: readonly Moved[]) => {
      for (const group of was) await client.call("cleanup.retype", group);
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });
  const move = useMutation({
    mutationFn: async ({ row, to }: { row: SectionRow; to: EmailType }) => {
      const was: Moved[] = [];
      let moved = 0;
      await idsOf(row, async (messageIds) => {
        const answer = await client.call("cleanup.retype", {
          accountId: row.accountId,
          type: to,
          messageIds,
        });
        moved += answer.moved;
        for (const group of answer.previous) was.push({ accountId: row.accountId, ...group });
        return answer.moved;
      });
      return { moved, was };
    },
    onSuccess: ({ moved, was }) => {
      if (moved === 0) toast(t("section.sender.none"));
      else undoToast(t("review.done.move", { count: moved }), () => moveBack.mutate(was));
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  const unlabel = useMutation({
    mutationFn: async (batchIds: readonly string[]) => {
      for (const batchId of batchIds) await client.call("cleanup.undo", { batchId });
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });
  /** A label leaves the mail in its type, so one batch (the newest 20,000) is all it reaches. */
  const label = useMutation({
    mutationFn: async ({ row, name }: { row: SectionRow; name: string }) => {
      const { messageIds } = await client.call("review.senderMessages", {
        accountId: row.accountId,
        type,
        senderKeys: [row.senderKey],
      });
      if (messageIds.length === 0) return { applied: 0, batchIds: [] };
      const answer = await client.call("cleanup.apply", {
        accountId: row.accountId,
        kind: "label",
        label: name,
        messageIds,
        confirmed: true,
      });
      return { applied: answer.applied, batchIds: answer.applied > 0 ? [answer.batchId] : [] };
    },
    onSuccess: ({ applied, batchIds }) => {
      if (applied === 0) toast(t("section.sender.none"));
      else undoToast(t("review.done.label", { count: applied }), () => unlabel.mutate(batchIds));
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  return { move, label };
}
