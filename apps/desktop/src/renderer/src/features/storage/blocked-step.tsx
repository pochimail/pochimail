import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery } from "@tanstack/react-query";
import { ErrorScreen } from "#renderer/lib/error-screen.tsx";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { storageStatusQuery } from "#renderer/lib/query/desktop-queries.ts";

export type StorageApi = Window["pochimail"]["storage"];

export function BlockedStep({ storage }: { storage: StorageApi }) {
  const t = useT();
  const status = useQuery(storageStatusQuery(storage));
  if (!status.isError && status.data !== "blocked") return null;
  const restart = () =>
    void storage.restart().catch((error: unknown) => logFailure("storage.restart", error));
  return (
    <div className="fixed inset-0 z-50 overflow-auto bg-background">
      <ErrorScreen
        title={t("storage.blocked.title")}
        description={t("storage.blocked.description")}
        details={t("storage.blocked.details")}
        onRetry={restart}
      />
    </div>
  );
}
