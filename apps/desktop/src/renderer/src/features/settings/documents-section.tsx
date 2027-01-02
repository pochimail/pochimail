import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FolderProps, FolderTrail, folderLabel } from "#renderer/lib/folder-control.tsx";
import { documentKindsQuery } from "#renderer/lib/query/document-queries.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { SettingsLabel, SettingsRow, SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function FolderRow(props: FolderProps) {
  const t = useT();
  return (
    <SettingsRow>
      <SettingsLabel>{folderLabel(props.folder, t)}</SettingsLabel>
      <span className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-2 text-ui">
        <FolderTrail {...props} />
      </span>
    </SettingsRow>
  );
}

export function DocumentsSection() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const { accountIds } = useSelectedAccounts();
  const kinds = useQuery(documentKindsQuery(client, accountIds));
  const chooseFolder = useMutation({
    mutationFn: () => client.call("documents.chooseFolder", { kind: null }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.documents() }),
  });
  if (accountIds.length === 0) return null;
  return (
    <SettingsSection id="settings-documents" title={t("documents.title")}>
      {kinds.isPending && <SettingsRow aria-hidden="true" className="h-16" />}
      {kinds.data !== undefined && (
        <FolderRow
          folder={kinds.data.fallback}
          failed={chooseFolder.isError}
          busy={chooseFolder.isPending}
          onChoose={() => chooseFolder.mutate()}
        />
      )}
      {kinds.isError && (
        <SettingsRow role="alert">
          <SettingsLabel>{t("documents.says.error")}</SettingsLabel>
          <Button variant="secondary" size="sm" onClick={() => void kinds.refetch()}>
            {t("documents.retry")}
          </Button>
        </SettingsRow>
      )}
    </SettingsSection>
  );
}
