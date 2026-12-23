import { useEffect } from "react";
import { useAppearance } from "#renderer/features/settings/appearance.tsx";
import type { WindowTheme } from "#shared/window-chrome.ts";

export function TitleBar() {
  return (
    <div
      data-slot="title-bar"
      aria-hidden="true"
      className="h-[env(titlebar-area-height,0px)] shrink-0 bg-sidebar [-webkit-app-region:drag] [app-region:drag]"
    />
  );
}

export function WindowThemeSync({
  setWindowTheme,
}: {
  readonly setWindowTheme: (theme: WindowTheme) => Promise<void>;
}) {
  const { resolvedTheme } = useAppearance();
  useEffect(() => {
    void setWindowTheme(resolvedTheme);
  }, [setWindowTheme, resolvedTheme]);
  return null;
}
