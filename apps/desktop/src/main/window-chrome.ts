import tokens from "@pochimail/ui/tokens.json" with { type: "json" };
import type { BrowserWindowConstructorOptions, TitleBarOverlayOptions } from "electron";
import {
  type WindowTheme,
  windowChromeChannels,
  windowThemeSchema,
} from "#shared/window-chrome.ts";
import { type IpcHandle, onlyFromAppPage } from "./ipc-guard.ts";

export const TITLE_BAR_HEIGHT = 40;

const TRAFFIC_LIGHT_INSET = (TITLE_BAR_HEIGHT - 14) / 2;

export const titleBarOverlay = (theme: WindowTheme): TitleBarOverlayOptions => ({
  color: tokens.color[theme].sidebar.$value,
  symbolColor: tokens.color[theme].text.$value,
  height: TITLE_BAR_HEIGHT,
});

export const windowChromeOptions = (
  platform: NodeJS.Platform,
  theme: WindowTheme,
): BrowserWindowConstructorOptions =>
  platform === "darwin"
    ? {
        titleBarStyle: "hidden",
        titleBarOverlay: { height: TITLE_BAR_HEIGHT },
        trafficLightPosition: { x: TRAFFIC_LIGHT_INSET, y: TRAFFIC_LIGHT_INSET },
      }
    : { titleBarStyle: "hidden", titleBarOverlay: titleBarOverlay(theme) };

export type WindowChromeDeps = {
  ipc: { handle: IpcHandle };
  isAppUrl: (url: string) => boolean;
  platform: NodeJS.Platform;
  windows: () => readonly { setTitleBarOverlay: (options: TitleBarOverlayOptions) => void }[];
};

export const registerWindowChrome = (deps: WindowChromeDeps): void => {
  const guarded = onlyFromAppPage(deps.isAppUrl);
  deps.ipc.handle(
    windowChromeChannels.setTheme,
    guarded((theme) => {
      const overlay = titleBarOverlay(windowThemeSchema.parse(theme));
      if (deps.platform === "darwin") return;
      for (const window of deps.windows()) window.setTitleBarOverlay(overlay);
    }),
  );
};
