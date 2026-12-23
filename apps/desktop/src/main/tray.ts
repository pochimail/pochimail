import { join } from "node:path";
import type { Menu, NativeImage, Tray } from "electron";

export const trayImageFile = (platform: NodeJS.Platform, dark: boolean): string => {
  if (platform === "darwin") return "trayTemplate.png";
  return `tray-${dark ? "dark" : "light"}-theme.${platform === "win32" ? "ico" : "png"}`;
};

type TrayLike = Pick<Tray, "setImage" | "setToolTip" | "setContextMenu" | "destroy">;

export type TrayDeps = {
  readonly platform: NodeJS.Platform;
  readonly imagesDir: string;
  readonly theme: {
    readonly shouldUseDarkColors: boolean;
    on: (event: "updated", listener: () => void) => void;
    off: (event: "updated", listener: () => void) => void;
  };
  readonly createTray: (image: NativeImage) => TrayLike;
  readonly imageFromPath: (path: string, template: boolean) => NativeImage;
  readonly buildMenu: (items: readonly { label: string; click: () => void }[]) => Menu;
  readonly labels: { readonly tooltip: string; readonly open: string; readonly quit: string };
  readonly openApp: () => void;
  readonly quit: () => void;
};

export const createAppTray = (deps: TrayDeps): { dispose: () => void } => {
  const image = () =>
    deps.imageFromPath(
      join(deps.imagesDir, trayImageFile(deps.platform, deps.theme.shouldUseDarkColors)),
      deps.platform === "darwin",
    );
  const tray = deps.createTray(image());
  tray.setToolTip(deps.labels.tooltip);
  tray.setContextMenu(
    deps.buildMenu([
      { label: deps.labels.open, click: deps.openApp },
      { label: deps.labels.quit, click: deps.quit },
    ]),
  );
  const onThemeChange = () => {
    if (deps.platform !== "darwin") tray.setImage(image());
  };
  deps.theme.on("updated", onThemeChange);
  return {
    dispose: () => {
      deps.theme.off("updated", onThemeChange);
      tray.destroy();
    },
  };
};
