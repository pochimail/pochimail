import tokens from "@pochimail/ui/tokens.json" with { type: "json" };
import type { TitleBarOverlayOptions } from "electron";
import { describe, expect, it, vi } from "vitest";
import { windowChromeChannels } from "../shared/window-chrome.ts";
import type { IpcSender } from "./ipc-guard.ts";
import {
  registerWindowChrome,
  TITLE_BAR_HEIGHT,
  titleBarOverlay,
  windowChromeOptions,
} from "./window-chrome.ts";

const appPage = { senderFrame: { url: "file:///app/index.html" } };
const isAppUrl = (url: string): boolean => url === appPage.senderFrame.url;

const setThemeOn = (platform: NodeJS.Platform) => {
  const handlers = new Map<string, (event: IpcSender, ...args: unknown[]) => unknown>();
  const window = { setTitleBarOverlay: vi.fn<(options: TitleBarOverlayOptions) => void>() };
  registerWindowChrome({
    ipc: { handle: (channel, listener) => void handlers.set(channel, listener) },
    isAppUrl,
    platform,
    windows: () => [window],
  });
  const handler = handlers.get(windowChromeChannels.setTheme);
  if (handler === undefined) throw new Error("no handler");
  return { window, setTheme: (event: IpcSender, theme: unknown) => handler(event, theme) };
};

describe("window chrome", () => {
  // Guards: the macOS buttons off-centre in the bar, or the bar losing the env(titlebar-area-*) values it is laid out with.
  it("centres the macOS buttons in a bar of the shared height", () => {
    const options = windowChromeOptions("darwin", "light");
    expect(options.titleBarStyle).toBe("hidden");
    expect(options.titleBarOverlay).toEqual({ height: TITLE_BAR_HEIGHT });
    expect(options.trafficLightPosition).toEqual({ x: 13, y: 13 });
  });

  // Guards: Windows or Linux keeping a native frame above the bar, or buttons not in the bar's colour.
  it.each(["win32", "linux"] as const)(
    "draws the %s buttons over the bar in the theme's colours",
    (platform) => {
      expect(windowChromeOptions(platform, "dark")).toEqual({
        titleBarStyle: "hidden",
        titleBarOverlay: {
          color: tokens.color.dark.sidebar.$value,
          symbolColor: tokens.color.dark.text.$value,
          height: TITLE_BAR_HEIGHT,
        },
      });
    },
  );

  // Guards: the buttons staying in the OS theme after the user picks another one in the app.
  it("repaints the Windows and Linux buttons in the theme the page shows", () => {
    for (const platform of ["win32", "linux"] as const) {
      const { window, setTheme } = setThemeOn(platform);
      setTheme(appPage, "dark");
      expect(window.setTitleBarOverlay).toHaveBeenCalledWith(titleBarOverlay("dark"));
    }
    const mac = setThemeOn("darwin");
    mac.setTheme(appPage, "dark");
    expect(mac.window.setTitleBarOverlay).not.toHaveBeenCalled();
  });

  // Guards: another frame, or anything but a theme name, changing the window frame.
  it("refuses other senders and other values", () => {
    const { window, setTheme } = setThemeOn("win32");
    expect(() => setTheme({ senderFrame: { url: "https://evil.example" } }, "dark")).toThrow();
    expect(() => setTheme(appPage, "#ff0000")).toThrow();
    expect(window.setTitleBarOverlay).not.toHaveBeenCalled();
  });
});
