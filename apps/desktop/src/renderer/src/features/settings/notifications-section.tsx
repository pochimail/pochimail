import { Icon } from "@pochimail/ui/components/icon";
import { toast } from "@pochimail/ui/components/sonner";
import { Switch } from "@pochimail/ui/components/switch";
import { useT } from "@pochimail/ui/i18n/i18n-provider.tsx";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { logFailure } from "#renderer/lib/log-failure.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import { settingsQuery } from "#renderer/lib/query/settings-queries.ts";
import { SETTINGS_ROW } from "#renderer/lib/settings-row.ts";
import { SettingsSection } from "#renderer/lib/settings-section.tsx";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import { type AppSettings, DEFAULT_APP_SETTINGS } from "#shared/settings.ts";

export function NotificationsSection() {
  const t = useT();
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const settings = useQuery(settingsQuery(client));
  const saved = useRef<boolean | undefined>(undefined);
  const enabled = settings.data?.notifications ?? DEFAULT_APP_SETTINGS.notifications;

  const setNotifications = (notifications: boolean) =>
    queryClient.setQueryData(queryKeys.settings(), (current: AppSettings | undefined) => ({
      ...(current ?? DEFAULT_APP_SETTINGS),
      notifications,
    }));

  const change = async (next: boolean) => {
    saved.current ??= enabled;
    setNotifications(next);
    try {
      await client.call("settings.update", { notifications: next });
      saved.current = next;
    } catch (error) {
      logFailure("settings.update", error);
      setNotifications(saved.current);
      toast.error(t("settings.saveFailed"));
    }
  };

  return (
    <SettingsSection id="settings-notifications" title={t("settings.notifications")}>
      <li className={SETTINGS_ROW}>
        <Icon name="alert" className="size-4 text-muted-foreground" />
        <span className="flex min-w-48 flex-1 flex-col gap-0.5">
          <span id="settings-notifications-label" className="text-body font-medium">
            {t("settings.notifications.label")}
          </span>
          <span id="settings-notifications-hint" className="text-ui text-muted-foreground">
            {t("settings.notifications.hint")}
          </span>
        </span>
        <Switch
          checked={enabled}
          disabled={settings.data === undefined}
          aria-labelledby="settings-notifications-label"
          aria-describedby="settings-notifications-hint"
          onCheckedChange={(next) => void change(next)}
        />
      </li>
    </SettingsSection>
  );
}
