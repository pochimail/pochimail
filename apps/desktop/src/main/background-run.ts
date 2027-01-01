import type { App, BrowserWindow, BrowserWindowConstructorOptions } from "electron";

declare const __POCHIMAIL_DEMO__: boolean | undefined;

/** An automated run must not take focus from the person using the computer. Never in a release build. */
export const backgroundRun = (env: Readonly<Record<string, string | undefined>>): boolean =>
  typeof __POCHIMAIL_DEMO__ !== "undefined" &&
  __POCHIMAIL_DEMO__ &&
  env.POCHIMAIL_BACKGROUND === "1";

/** No Dock icon and no activation at launch, which only macOS does. Call before the app is ready. */
export const stayBehind = (
  app: Pick<App, "setActivationPolicy">,
  platform: NodeJS.Platform,
): void => {
  if (platform === "darwin") app.setActivationPolicy("accessory");
};

/**
 * No taskbar entry, and the size a test asks for: macOS shrinks a window shown inactive to the
 * screen. Linux has no `skipTaskbar`; window managers leave toolbars out.
 */
export const backgroundWindowOptions = (
  platform: NodeJS.Platform,
): BrowserWindowConstructorOptions =>
  platform === "linux" ? { type: "toolbar" } : { skipTaskbar: true, enableLargerThanScreen: true };

type BackgroundWindow = Pick<
  BrowserWindow,
  "setIgnoreMouseEvents" | "setOpacity" | "setShape" | "showInactive"
> & { webContents: Pick<BrowserWindow["webContents"], "setBackgroundThrottling"> };

/** Shown, so it renders and reports itself visible, but unseen, click-through and never active. */
export const showBehind = (window: BackgroundWindow, platform: NodeJS.Platform): void => {
  window.webContents.setBackgroundThrottling(false);
  window.setIgnoreMouseEvents(true);
  // Linux ignores opacity, so one pixel of the window is left to draw.
  if (platform === "linux") window.setShape([{ x: 0, y: 0, width: 1, height: 1 }]);
  else window.setOpacity(0);
  window.showInactive();
};
