import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { activityTarget } from "#renderer/lib/query/activity-query.ts";
import { queryRoots } from "#renderer/lib/query/keys.ts";
import { invalidateAfterCleanup, MOVE_KEY, useMoving } from "#renderer/lib/query/review-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { ActivityEntry } from "./activity-words.ts";
import { undoEntry } from "./undo-entry.ts";

export function useActivityUndo(account: string | undefined) {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const moving = useMoving();
  const undo = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: (move: { entry: ActivityEntry; skipped?: ReadonlySet<string> | undefined }) =>
      undoEntry(client, move.entry, account, move.skipped),
    onSuccess: (result, { entry }) => {
      const count = result.emailsUndone;
      if (result.failed > 0) {
        toast.error(
          count > 0
            ? t("activity.undoPartial", { count, rest: result.emailsRemaining })
            : t("activity.undoFailed"),
        );
      } else if (result.undone > 0) {
        const key = entry.unsubscribed > 0 ? "activity.putBack.unsubscribed" : "activity.putBack";
        toast(t(key, { count }));
      }
    },
    onError: (error) => {
      logFailure("activity.undo", error);
      toast.error(t("activity.undoFailed"));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryRoots.activity });
      void queryClient.invalidateQueries({ queryKey: queryRoots.overview });
    },
  });
  const cancel = useMutation({
    mutationKey: MOVE_KEY,
    mutationFn: (entry: ActivityEntry) => client.call("cleanup.cancel", activityTarget(entry)),
    onSuccess: ({ kept }) => {
      if (kept > 0) toast.error(t("activity.cancelTooLate"));
    },
    onError: (error) => {
      logFailure("cleanup.cancel", error);
      toast.error(t("activity.cancelFailed"));
    },
    onSettled: () => invalidateAfterCleanup(queryClient),
  });
  return {
    cancel: cancel.mutate,
    busy: moving,
    undoingId: undo.isPending ? undo.variables.entry.actionId : undefined,
    run: undo.mutate,
  };
}
