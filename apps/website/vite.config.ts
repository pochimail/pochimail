import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { BASE_PATH } from "./src/site.ts";

// Static pages only: Vite bundles the stylesheet and the assets, scripts/build.ts renders the pages.
export default defineConfig({
  base: BASE_PATH,
  plugins: [tailwindcss()],
  build: { assetsInlineLimit: 0 },
});
