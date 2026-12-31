import { toast } from "@pochimail/ui/components/sonner";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { settingsQuery } from "#renderer/lib/query/settings-queries.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

/** Each account's answer to "may labels be folders?", and the one way to give it. */
export function useLabelFolders() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const settings = useQuery(settingsQuery(client));
  const answer = async (accountId: string, allowed: boolean): Promise<boolean> => {
    try {
      await client.call("settings.update", { labelFolders: { [accountId]: allowed } });
    } catch (error) {
      logFailure("settings.update", error);
      toast.error(t("settings.saveFailed"));
      return false;
    }
    await queryClient.invalidateQueries({ queryKey: queryKeys.settings() });
    return true;
  };
  return { answers: settings.data?.labelFolders, answer };
}
