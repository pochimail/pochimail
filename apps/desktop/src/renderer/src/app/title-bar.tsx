import { useEffect } from "react";
import { useAppearance } from "#renderer/features/settings/appearance.tsx";
import type { WindowTheme } from "#shared/window-chrome.ts";

/**
 * The window's title bar: a strip across the top that drags the window, with the system buttons drawn over it (macOS
 * left, Windows and Linux right). Main sets its height; where there are no buttons (macOS full screen, a browser) it has
 * none. It needs nothing loaded, so loading, failure and crash screens keep it.
 */
export function TitleBar() {
  return (
    <div
      data-slot="title-bar"
      aria-hidden="true"
      className="h-[env(titlebar-area-height,0px)] shrink-0 bg-sidebar [-webkit-app-region:drag] [app-region:drag]"
    />
  );
}

/** Tells main the theme on screen, so the Windows and Linux buttons on the title bar match it. */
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
