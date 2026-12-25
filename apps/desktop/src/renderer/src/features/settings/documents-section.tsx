import { Button } from "@pochimail/ui/components/button";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FolderProps, FolderTrail, folderLabel } from "#renderer/lib/folder-control.tsx";
import { documentKindsQuery } from "#renderer/lib/query/document-queries.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useSelectedAccounts } from "#renderer/lib/use-selected-accounts.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

export function FolderRow(props: FolderProps) {
  return (
    <li className={SETTINGS_ROW}>
      <span className="flex min-w-48 flex-1 flex-col gap-0.5">
        <span className="text-body font-medium">{folderLabel(props.folder, props.t)}</span>
        <span className="text-caption text-muted-foreground">
          {props.t("documents.default.inside")}
        </span>
      </span>
      <span className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-2 text-ui">
        <FolderTrail {...props} />
      </span>
    </li>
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
      {kinds.isPending && <li aria-hidden="true" className={`${SETTINGS_ROW} h-16`} />}
      {kinds.data !== undefined && (
        <FolderRow
          folder={kinds.data.fallback}
          failed={chooseFolder.isError}
          busy={chooseFolder.isPending}
          onChoose={() => chooseFolder.mutate()}
          t={t}
        />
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
