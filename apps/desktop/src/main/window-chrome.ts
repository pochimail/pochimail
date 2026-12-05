import tokens from "@pochimail/ui/tokens.json" with { type: "json" };
import type { BrowserWindowConstructorOptions, TitleBarOverlayOptions } from "electron";
import {
  type WindowTheme,
  windowChromeChannels,
  windowThemeSchema,
} from "../shared/window-chrome.ts";
import { type IpcHandle, onlyFromAppPage } from "./ipc-guard.ts";

/** The title bar's height in px. The page reads it back as env(titlebar-area-height), so this is its only source. */
export const TITLE_BAR_HEIGHT = 40;

/** The macOS buttons are 14px tall: centred in the bar, and as far from the left edge as from the top. */
const TRAFFIC_LIGHT_INSET = (TITLE_BAR_HEIGHT - 14) / 2;

/** The Windows and Linux buttons sit on the bar in the sidebar colour, drawn in the text colour. */
export const titleBarOverlay = (theme: WindowTheme): TitleBarOverlayOptions => ({
  color: tokens.color[theme].sidebar.$value,
  symbolColor: tokens.color[theme].text.$value,
  height: TITLE_BAR_HEIGHT,
});

/**
 * The frame of the main window: no native title bar, the system buttons drawn over the page's own bar. The overlay also
 * turns on the env(titlebar-area-*) values the bar is laid out with, on macOS too, where the buttons keep their own colours.
 * On Windows and Linux the hidden title bar also hides the default menu bar (File, Edit, View…).
 */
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

/** The page says which theme it shows (its own choice may differ from the OS); Windows and Linux repaint their buttons. */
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
