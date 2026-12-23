import { defineConfig } from "vitest/config";
import { e2eSeamDefine } from "./src/shared/e2e-seam.ts";
import { galleryDefine } from "./src/shared/gallery-build.ts";

export default defineConfig({
  define: { ...galleryDefine(true), ...e2eSeamDefine({}) },
  // Guards: a cold Windows runner failing the queue on vitest's 5 s default, with no regression (real-worker tests open an encrypted SQLite file and a loopback server).
  test: { setupFiles: ["./src/test-setup.ts"], testTimeout: 30_000, hookTimeout: 30_000 },
});
