import type { EmailType } from "@pochimail/classification/model/email-type";
import { toast, undoToast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { holdSenderFill } from "#renderer/lib/sender-fill.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { SectionRow } from "./section-plan.ts";

type Moved = { accountId: string; type: EmailType; messageIds: string[] };

/**
 * The quiet actions of one open sender, outside the plan: move its mail to another type, which teaches the sender
 * (#287), or add it to a topic. Each acts at once and offers Undo. `onLeft` hears of a sender whose mail moved out of
 * the section, or came back: the plan forgets it either way.
 */
export function useSenderActions(type: EmailType, onLeft: (row: SectionRow) => void) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const refresh = () => {
    for (const root of ["review", "mailbox", "overview", "activity"])
      void queryClient.invalidateQueries({ queryKey: [root] });
  };
  const moveBack = useMutation({
    mutationFn: async ({ row, was }: { row: SectionRow; was: readonly Moved[] }) => {
      // Back in the section, the sender starts again from Pochi's picks: nothing left of the plan is about it.
      onLeft(row);
      for (const group of was) await client.call("cleanup.retype", group);
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });
  /**
   * Moves the sender's mail a batch at a time while more is left (each batch leaves the type, so the next is new
   * mail). A failure part way keeps what moved, with its Undo.
   */
  const move = useMutation({
    mutationFn: async ({ row, to }: { row: SectionRow; to: EmailType }) => {
      const was: Moved[] = [];
      let moved = 0;
      let failed = false;
      // Each batch asks for the sender by key: no fill may change it until the move ends, even if the section closes.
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
      } catch {
        failed = true;
      } finally {
        release();
      }
      return { row, moved, was, failed };
    },
    onSuccess: ({ row, moved, was, failed }) => {
      // Only a sender whose mail all left the section is forgotten: after a partial move the person's choices about it still hold.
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
      if (messageIds.length === 0) return { applied: 0, queued: 0, batchIds: [] };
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
      };
    },
    onSuccess: ({ applied, queued, batchIds }) => {
      // Offline, the label waits in the queue and applies by itself later: say so, with no Undo yet.
      if (queued > 0) toast(t("section.sender.queued", { count: queued }));
      else if (applied === 0) toast(t("section.sender.none"));
      else undoToast(t("review.done.label", { count: applied }), () => unlabel.mutate(batchIds));
    },
    onError: () => toast.error(t("review.failed")),
    onSettled: refresh,
  });

  return { move, label };
}
