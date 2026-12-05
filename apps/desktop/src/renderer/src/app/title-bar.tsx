import { useEffect } from "react";
import type { WindowTheme } from "#shared/window-chrome.ts";
import { useAppearance } from "../features/settings/appearance.tsx";

/**
 * The window's title bar: a strip across the top that drags the window, with the system buttons drawn over it (macOS
 * left, Windows and Linux right). Main sets its height; where there are no buttons (macOS full screen, a browser) it has
 * none. It tells main the theme on screen so the buttons match it.
 */
export function TitleBar({
  setWindowTheme,
}: {
  readonly setWindowTheme: (theme: WindowTheme) => Promise<void>;
}) {
  const { resolvedTheme } = useAppearance();
  useEffect(() => {
    void setWindowTheme(resolvedTheme);
  }, [setWindowTheme, resolvedTheme]);
  return (
    <div
      data-slot="title-bar"
      aria-hidden="true"
      className="h-[env(titlebar-area-height,0px)] shrink-0 bg-sidebar [-webkit-app-region:drag] [app-region:drag]"
    />
  );
}
