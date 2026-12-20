import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useAppLocale } from "#renderer/lib/locale.ts";
import { queryKeys } from "#renderer/lib/query/keys.ts";
import {
  applyTheme,
  followSystemTheme,
  prefersDark,
  resolveTheme,
  subscribeSystemDark,
} from "#renderer/lib/theme.ts";
import { useWorkerClient } from "#renderer/lib/worker-context.tsx";
import type { RpcClient } from "#shared/ipc/client.ts";
import {
  type AppSettings,
  DEFAULT_APP_SETTINGS,
  type Motion,
  type Theme,
} from "#shared/settings.ts";

type Persist = Promise<void>;
type ThemePatch = { readonly theme: Theme };
type LocalePatch = { readonly locale: UserLocale };
type MotionPatch = { readonly motion: Motion };
type ScenesPatch = { readonly scenes: boolean };
type SettingsPatch = ThemePatch | LocalePatch | MotionPatch | ScenesPatch;
type PendingAppearance = Partial<Pick<AppSettings, "theme" | "locale" | "motion" | "scenes">>;

type Appearance = {
  readonly theme: Theme;
  readonly resolvedTheme: "light" | "dark";
  readonly locale: UserLocale;
  readonly motion: Motion;
  readonly scenes: boolean;
  readonly selectTheme: (theme: Theme) => Persist;
  readonly selectLocale: (locale: UserLocale) => Persist;
  readonly selectMotion: (motion: Motion) => Persist;
  readonly selectScenes: (scenes: boolean) => Persist;
};

async function saveKeepingTheVisibleChoice(client: RpcClient, patch: SettingsPatch): Persist {
  try {
    await client.call("settings.update", patch);
  } catch {}
}

const AppearanceContext = createContext<Appearance | undefined>(undefined);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const client = useWorkerClient();
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: queryKeys.settings(),
    queryFn: () => client.call("settings.get"),
  });
  const systemLocale = useAppLocale();
  const [pending, setPending] = useState<PendingAppearance>({});
  const theme = pending.theme ?? settings.data?.theme ?? DEFAULT_APP_SETTINGS.theme;
  const locale = pending.locale ?? settings.data?.locale ?? systemLocale;
  const motion = pending.motion ?? settings.data?.motion ?? DEFAULT_APP_SETTINGS.motion;
  const scenes = pending.scenes ?? settings.data?.scenes ?? DEFAULT_APP_SETTINGS.scenes;
  const systemDark = useSyncExternalStore(subscribeSystemDark, prefersDark);
  const resolvedTheme = resolveTheme(theme, systemDark);

  useLayoutEffect(() => followSystemTheme(theme), [theme]);
  useEffect(() => {
    if (settings.data !== undefined) setPending({});
  }, [settings.data]);

  const select = useCallback(
    async (patch: SettingsPatch) => {
      void queryClient.cancelQueries({ queryKey: queryKeys.settings() }, { revert: false });
      if ("theme" in patch) applyTheme(patch.theme);
      setPending((current) => ({ ...current, ...patch }));
      queryClient.setQueryData(queryKeys.settings(), (current: AppSettings | undefined) => ({
        ...(current ?? DEFAULT_APP_SETTINGS),
        ...patch,
      }));
      await saveKeepingTheVisibleChoice(client, patch);
    },
    [client, queryClient],
  );

  const value = useMemo<Appearance>(
    () => ({
      theme,
      resolvedTheme,
      locale,
      motion,
      scenes,
      selectTheme: (theme) => select({ theme }),
      selectLocale: (locale) => select({ locale }),
      selectMotion: (motion) => select({ motion }),
      selectScenes: (scenes) => select({ scenes }),
    }),
    [theme, resolvedTheme, locale, motion, scenes, select],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): Appearance {
  const value = useContext(AppearanceContext);
  if (value === undefined) throw new Error("appearance controller is not mounted");
  return value;
}
