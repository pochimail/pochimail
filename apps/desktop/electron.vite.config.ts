import { resolve } from "node:path";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import type { Plugin } from "vite";
import { oauthClientDefine } from "./packaging/oauth-client-define.ts";
import { recordBundled } from "./packaging/record-bundled.ts";
import { isReleaseBuild } from "./packaging/signing-mode.ts";
import { buildCsp } from "./src/shared/csp.ts";
import { adoptRuntimeStyles } from "./src/shared/csp-safe-styles.ts";
import { e2eSeamDefine } from "./src/shared/e2e-seam.ts";
import {
  demoDefine,
  E2E_OUT_DIR,
  galleryDefine,
  galleryEnabled,
} from "./src/shared/gallery-build.ts";

const injectCsp = (): Plugin => {
  let dev = false;
  return {
    name: "pochimail:csp",
    configResolved: (config) => {
      dev = config.command === "serve";
    },
    transformIndexHtml: (html) => html.replace("%CSP%", buildCsp({ dev })),
  };
};

const cspSafeStyles = (): Plugin => ({
  name: "pochimail:csp-safe-styles",
  transform: (code, id) => {
    const rewritten = adoptRuntimeStyles(id, code);
    return rewritten === null ? null : { code: rewritten, map: null };
  },
});

const outRoot = resolve(
  import.meta.dirname,
  process.env.POCHIMAIL_E2E === "1" ? E2E_OUT_DIR : "out",
);

export default defineConfig(({ command }) => ({
  main: {
    plugins: [recordBundled()],
    define: {
      __POCHIMAIL_RELEASE__: JSON.stringify(isReleaseBuild(process.env)),
      ...e2eSeamDefine(process.env),
      ...demoDefine(galleryEnabled(command, process.env)),
      ...oauthClientDefine(process.env),
    },
    build: {
      outDir: resolve(outRoot, "main"),
      rollupOptions: {
        input: {
          index: resolve(import.meta.dirname, "src/main/entry.ts"),
          app: resolve(import.meta.dirname, "src/main/main.ts"),
          worker: resolve(import.meta.dirname, "src/worker/worker.ts"),
          "model-host": resolve(import.meta.dirname, "src/model-host/model-host.ts"),
          "runtime-smoke": resolve(import.meta.dirname, "src/model-host/runtime-smoke.ts"),
          "storage-smoke": resolve(import.meta.dirname, "src/worker/storage-smoke.ts"),
        },
      },
    },
  },
  preload: {
    plugins: [recordBundled()],
    build: {
      outDir: resolve(outRoot, "preload"),
      rollupOptions: {
        input: { index: resolve(import.meta.dirname, "src/preload/preload.ts") },
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
  renderer: {
    root: resolve(import.meta.dirname, "src/renderer"),
    define: galleryDefine(galleryEnabled(command, process.env)),
    build: {
      outDir: resolve(outRoot, "renderer"),
      rollupOptions: { input: { index: resolve(import.meta.dirname, "src/renderer/index.html") } },
    },
    plugins: [
      recordBundled(),
      injectCsp(),
      cspSafeStyles(),
      tailwindcss(),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
    ],
  },
}));
