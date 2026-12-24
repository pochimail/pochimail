import { Button } from "@pochimail/ui/components/button";
import { Switch } from "@pochimail/ui/components/switch";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { updateStateQuery } from "#renderer/lib/query/desktop-queries.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import type { CheckResult } from "#shared/update-calls.ts";
import { useUpdates } from "./updates-context.tsx";

type Shown = CheckResult | { status: "checking" } | { status: "none" };

export function UpdatesSection() {
  const updates = useUpdates();
  const t = useT();
  const [shown, setShown] = useState<Shown>({ status: "none" });
  const queryClient = useQueryClient();
  const stateQuery = updateStateQuery(updates);
  const { data: state, refetch } = useQuery(stateQuery);

  if (updates === null || !state?.enabled) return null;

  const checkNow = async (): Promise<void> => {
    setShown({ status: "checking" });
    const result = await updates.checkNow().catch((error: unknown): CheckResult => {
      logFailure("update.check", error);
      return { status: "failed" };
    });
    setShown(result);
    await refetch();
  };
  const available = shown.status === "available" ? shown.version : state.latest;
  const statusText = (): string => {
    if (shown.status === "checking") return t("update.checking");
    if (shown.status === "failed") return t("update.failed");
    if (available !== null) return t("update.available", { version: available });
    if (shown.status === "up-to-date") return t("update.upToDate");
    return t("update.current", { version: state.currentVersion });
  };

  return (
    <SettingsSection id="settings-updates" title={t("settings.updates")}>
      <li className={SETTINGS_ROW}>
        <span className="min-w-48 flex-1 text-body font-medium" aria-live="polite">
          {statusText()}
        </span>
        {available === null ? (
          <Button variant="secondary" size="sm" onClick={() => void checkNow()}>
            {t("update.checkNow")}
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() =>
              void updates.download().catch((error) => logFailure("update.download", error))
            }
          >
            {t("update.download")}
          </Button>
        )}
      </li>
      <li className={SETTINGS_ROW}>
        <span id="updates-auto-label" className="min-w-48 flex-1 text-body font-medium">
          {t("update.auto")}
        </span>
        <Switch
          aria-labelledby="updates-auto-label"
          checked={state.autoCheck}
          onCheckedChange={(autoCheck) => {
            queryClient.setQueryData(stateQuery.queryKey, { ...state, autoCheck });
            void updates.setAutoCheck(autoCheck).catch((error) => logFailure("update.auto", error));
          }}
        />
      </li>
    </SettingsSection>
  );
}
