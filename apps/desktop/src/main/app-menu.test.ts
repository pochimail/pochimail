import type { MenuItemConstructorOptions } from "electron";
import { describe, expect, it, vi } from "vitest";
import { appMenuTemplate } from "./app-menu.ts";

const itemsOf = (items: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] =>
  items.flatMap((item) => [item, ...itemsOf((item.submenu ?? []) as MenuItemConstructorOptions[])]);

const menu = (platform: NodeJS.Platform, packaged = true, openSettings = vi.fn()) =>
  itemsOf(appMenuTemplate({ platform, packaged, locale: "en", openSettings }));

const rolesOf = (items: MenuItemConstructorOptions[]) => items.flatMap((item) => item.role ?? []);

const platforms: NodeJS.Platform[] = ["darwin", "win32", "linux"];

describe("app menu", () => {
  // Guards: a release build offering Reload and Developer Tools.
  it.each(platforms)("has no developer entries when packaged on %s", (platform) => {
    const roles = rolesOf(menu(platform));
    for (const role of ["reload", "forceReload", "toggleDevTools"])
      expect(roles).not.toContain(role);
    expect(rolesOf(menu(platform, false))).toContain("toggleDevTools");
  });

  // Guards: copy, paste, closing or quitting from the keyboard stopping after the menu was replaced.
  it.each(platforms)("keeps the edit, window and quit roles on %s", (platform) => {
    expect(rolesOf(menu(platform))).toEqual(
      expect.arrayContaining([
        "undo",
        "redo",
        "cut",
        "copy",
        "paste",
        "selectAll",
        "minimize",
        "close",
        "quit",
        "zoomIn",
        "togglefullscreen",
      ]),
    );
  });

  // Guards: no way to open Settings from the menu or with the platform's usual shortcut.
  it.each(platforms)("opens Settings on Cmd or Ctrl+comma on %s", (platform) => {
    const openSettings = vi.fn();
    const settings = menu(platform, true, openSettings).find(
      (item) => item.accelerator === "CmdOrCtrl+,",
    );
    expect(settings?.click).toBeDefined();
    (settings as { click: () => void }).click();
    expect(openSettings).toHaveBeenCalledOnce();
  });

  // Guards: an English menu in a French or Japanese system.
  it.each(["fr", "ja"] as const)("labels every entry in %s", (locale) => {
    const build = (of: "en" | "fr" | "ja") =>
      itemsOf(
        appMenuTemplate({ platform: "darwin", packaged: true, locale: of, openSettings: vi.fn() }),
      )
        .filter((item) => item.type !== "separator" && item.role !== "appMenu")
        .map((item) => item.label);
    const translated = build(locale);
    expect(translated).not.toContain(undefined);
    expect(translated).not.toEqual(build("en"));
  });
});
