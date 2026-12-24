import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function useModelActions() {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const t = useT();
  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.modelsStatus() });
  const run = async (action: () => Promise<unknown>) => {
    await action().catch((error) => {
      logFailure("models.action", error);
      toast.error(t("ai.actionFailed"));
    });
    await refresh();
  };
  return {
    verify: () => run(() => client.call("models.verify")),
    retry: () => run(() => client.call("models.retry")),
    remove: (modelId: string) => run(() => client.call("models.delete", { modelId })),
    select: (modelId: string | null) =>
      run(async () => {
        if (!(await client.call("models.select", { modelId }))) throw new Error("refused");
      }),
    redownload: (modelId: string) =>
      run(async () => {
        await client.call("models.delete", { modelId });
        await client.call("models.retry");
      }),
  };
}
