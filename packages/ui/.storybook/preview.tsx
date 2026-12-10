import "@pochimail/ui/globals.css";
import { withThemeByClassName } from "@storybook/addon-themes";
import type { Preview } from "@storybook/react-vite";

const preview: Preview = {
  decorators: [
    withThemeByClassName({ themes: { light: "", dark: "dark" }, defaultTheme: "light" }),
  ],
  parameters: {
    layout: "centered",
    backgrounds: { disabled: true },
    a11y: { test: "error" },
  },
};

export default preview;
