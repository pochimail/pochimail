import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { BASE_PATH } from "./src/site.ts";

export default defineConfig({
  base: BASE_PATH,
  plugins: [tailwindcss()],
  build: { assetsInlineLimit: 0 },
});
