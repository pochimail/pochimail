import { Button } from "@pochimail/ui/components/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateTitle,
} from "@pochimail/ui/components/empty-state";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { EraseDialog, UnreadableWarning } from "#renderer/features/settings/erase-dialog.tsx";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { useDeviceLabel } from "#renderer/lib/use-device-label.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";

/** The database cannot be read. Erasing is the way out, and only on the person's say. */
function DamagedStep() {
  const t = useT();
  const device = useDeviceLabel();
  const [confirming, setConfirming] = useState(false);
  return (
    <main className="mx-auto flex min-h-full w-full max-w-xl flex-col items-center justify-center p-8">
      <EmptyState object="envelope" className="w-full">
        <EmptyStateTitle>{t("storage.damaged.title")}</EmptyStateTitle>
        <EmptyStateDescription>
          {t("storage.damaged.description", { device })}
        </EmptyStateDescription>
        <EmptyStateActions>
          <Button onClick={() => setConfirming(true)}>{t("erase.open")}</Button>
        </EmptyStateActions>
      </EmptyState>
      {confirming && (
        <EraseDialog onClose={() => setConfirming(false)}>
          <UnreadableWarning />
        </EraseDialog>
      )}
    </main>
  );
}

/** Mounts nothing else over a damaged database: an empty app would pass for a fresh start. */
export function DatabaseGate({ children }: { readonly children: ReactNode }) {
  const client = useWorkerClient();
  const storage = useQuery({
    queryKey: queryKeys.storageState(),
    queryFn: () => client.call("storage.state"),
  });
  if (storage.isPending) return null;
  return storage.data?.damaged === true ? <DamagedStep /> : children;
}
