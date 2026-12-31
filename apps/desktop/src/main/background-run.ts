import type { App, BrowserWindow } from "electron";

declare const __POCHIMAIL_DEMO__: boolean | undefined;

/** An automated run on a Mac must not take focus from the person using it. Never in a release build. */
export const backgroundRun = (
  platform: NodeJS.Platform,
  env: Readonly<Record<string, string | undefined>>,
): boolean =>
  typeof __POCHIMAIL_DEMO__ !== "undefined" &&
  __POCHIMAIL_DEMO__ &&
  platform === "darwin" &&
  env.POCHIMAIL_BACKGROUND === "1";

type BackgroundWindow = Pick<
  BrowserWindow,
  "setOpacity" | "setIgnoreMouseEvents" | "showInactive"
> & { webContents: Pick<BrowserWindow["webContents"], "setBackgroundThrottling"> };

/** Shown, so it renders and reports itself visible, but see-through, click-through and never active. */
export const showBehind = (window: BackgroundWindow): void => {
  window.webContents.setBackgroundThrottling(false);
  window.setOpacity(0);
  window.setIgnoreMouseEvents(true);
  window.showInactive();
};

/** No Dock icon and no activation at launch. Call before the app is ready. */
export const stayBehind = (app: Pick<App, "setActivationPolicy">): void =>
  app.setActivationPolicy("accessory");
