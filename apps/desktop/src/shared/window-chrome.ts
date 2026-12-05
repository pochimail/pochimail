import { z } from "zod";

/** The page's one call about the window frame: which theme is on screen, so main paints the window controls to match. */
export const windowChromeChannels = { setTheme: "window-chrome:set-theme" } as const;

export const windowThemeSchema = z.enum(["light", "dark"]);
export type WindowTheme = z.infer<typeof windowThemeSchema>;
