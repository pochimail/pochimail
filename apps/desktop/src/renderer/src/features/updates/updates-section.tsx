import { Button } from "@pochimail/ui/components/button";
import { Switch } from "@pochimail/ui/components/switch";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useEffect, useState } from "react";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import type { CheckResult, UpdateState } from "#shared/update-calls.ts";
import { useUpdates } from "./updates-context.tsx";

type Shown = CheckResult | { status: "checking" } | { status: "none" };

export function UpdatesSection() {
  const updates = useUpdates();
  const t = useT();
  const [shown, setShown] = useState<Shown>({ status: "none" });
  const [state, setState] = useState<UpdateState | null>(null);

  useEffect(() => {
    void updates?.state().then(setState, () => undefined);
  }, [updates]);

  if (updates === null || state === null || !state.enabled) return null;

  const checkNow = async (): Promise<void> => {
    setShown({ status: "checking" });
    const result = await updates.checkNow().catch((): CheckResult => ({ status: "failed" }));
    setShown(result);
    setState(await updates.state());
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
          <Button size="sm" onClick={() => void updates.download()}>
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
            setState({ ...state, autoCheck });
            void updates.setAutoCheck(autoCheck);
          }}
        />
      </li>
    </SettingsSection>
  );
}
