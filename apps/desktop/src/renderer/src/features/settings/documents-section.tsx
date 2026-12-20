import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderControl } from "#renderer/lib/folder-control.tsx";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function DocumentsSection() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { accountIds, loaded } = useSelectedAccounts();
  const kinds = useQuery({
    queryKey: queryKeys.documentKinds(accountIds),
    enabled: loaded && accountIds.length > 0,
    queryFn: () => client.call("documents.kinds", { accountIds }),
  });
  const chooseFolder = useMutation({
    mutationFn: () => client.call("documents.chooseFolder", { kind: null }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.documents() }),
  });
  if (kinds.data === undefined && !kinds.isError) return null;
  return (
    <SettingsSection id="settings-documents" title={t("documents.title")}>
      {kinds.data !== undefined && (
        <li className={SETTINGS_ROW}>
          <FolderControl
            folder={kinds.data.fallback}
            failed={chooseFolder.isError}
            busy={chooseFolder.isPending}
            onChoose={() => chooseFolder.mutate()}
            t={t}
          />
        </li>
      )}
      {kinds.isError && (
        <li role="alert" className={SETTINGS_ROW}>
          <span className="min-w-48 flex-1 text-body font-medium">{t("documents.says.error")}</span>
          <Button variant="secondary" size="sm" onClick={() => void kinds.refetch()}>
            {t("documents.retry")}
          </Button>
        </li>
      )}
    </SettingsSection>
  );
}
