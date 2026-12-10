import { z } from "zod";

export const windowChromeChannels = { setTheme: "window-chrome:set-theme" } as const;

export const windowThemeSchema = z.enum(["light", "dark"]);
export type WindowTheme = z.infer<typeof windowThemeSchema>;
