import { t } from "@pochimail/ui/i18n/format.ts";
import type { UserLocale } from "@pochimail/ui/i18n/messages.ts";
import type { MenuItemConstructorOptions } from "electron";

export type AppMenuDeps = {
  readonly platform: NodeJS.Platform;
  readonly locale: UserLocale;
  readonly packaged: boolean;
  readonly openSettings: () => void;
};

const separator: MenuItemConstructorOptions = { type: "separator" };

export const appMenuTemplate = (deps: AppMenuDeps): MenuItemConstructorOptions[] => {
  const mac = deps.platform === "darwin";
  const say = (key: Parameters<typeof t>[0]) => t(key, undefined, { locale: deps.locale });
  const item = (
    role: NonNullable<MenuItemConstructorOptions["role"]>,
    key: Parameters<typeof t>[0],
  ): MenuItemConstructorOptions => ({ role, label: say(key) });
  const settings: MenuItemConstructorOptions = {
    label: say("menu.settings"),
    accelerator: "CmdOrCtrl+,",
    click: deps.openSettings,
  };
  const quit = item("quit", "tray.quit");
  const first: MenuItemConstructorOptions = mac
    ? {
        role: "appMenu",
        submenu: [
          item("about", "menu.about"),
          separator,
          settings,
          separator,
          item("services", "menu.services"),
          separator,
          item("hide", "menu.hide"),
          item("hideOthers", "menu.hideOthers"),
          item("unhide", "menu.showAll"),
          separator,
          quit,
        ],
      }
    : { label: say("menu.file"), submenu: [settings, separator, quit] };
  const developer: MenuItemConstructorOptions[] = deps.packaged
    ? []
    : [{ role: "reload" }, { role: "forceReload" }, { role: "toggleDevTools" }, separator];
  return [
    first,
    {
      label: say("menu.edit"),
      submenu: [
        item("undo", "action.undo"),
        item("redo", "menu.redo"),
        separator,
        item("cut", "menu.cut"),
        item("copy", "menu.copy"),
        item("paste", "menu.paste"),
        item("selectAll", "menu.selectAll"),
      ],
    },
    {
      label: say("menu.view"),
      submenu: [
        ...developer,
        item("resetZoom", "menu.actualSize"),
        item("zoomIn", "menu.zoomIn"),
        item("zoomOut", "menu.zoomOut"),
        separator,
        item("togglefullscreen", "menu.fullScreen"),
      ],
    },
    {
      label: say("menu.window"),
      ...(mac ? { role: "window" as const } : {}),
      submenu: [
        item("minimize", "menu.minimize"),
        ...(mac ? [item("zoom", "menu.zoom")] : []),
        item("close", "action.close"),
        ...(mac ? [separator, item("front", "menu.front")] : []),
      ],
    },
  ];
};
