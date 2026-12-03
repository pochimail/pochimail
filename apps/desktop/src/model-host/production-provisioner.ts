import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { bundledManifest } from "@pochimail/ai/manifest";
import { createModelStore } from "@pochimail/ai/model-store";
import { createLogger } from "@pochimail/logger/logger";
import { egressPolicy } from "@pochimail/net/egress/allowlist";
import { createModelDownloader } from "@pochimail/net/egress/model-download";
import { e2eModels } from "./e2e-models.ts";
import { detectHostTier } from "./hardware.ts";
import { createProvisioner, type ModelProvisioner } from "./provisioner.ts";

/**
 * The real provisioner: the bundled manifest, downloads over the egress allow-list into `dir`, and the tier detected
 * on this machine (remembered in `dir`, so a relaunch makes no measurement and no network call).
 */
export const createProductionProvisioner = (
  dir: string,
  env: Readonly<Record<string, string | undefined>> = {},
  onSwapped?: () => void,
): ModelProvisioner => {
  const e2e = e2eModels(env);
  const manifest = e2e?.manifest ?? bundledManifest;
  const detectionFile = join(dir, "hardware.json");
  const log = createLogger({
    sink: {
      write: (record) =>
        console.warn(
          JSON.stringify({ level: record.level, message: record.message, ...record.fields }),
        ),
    },
  });
  const store = createModelStore({
    dir,
    manifest,
    transport:
      e2e?.transport ??
      createModelDownloader({ allowlist: egressPolicy.createForModelDownloads() }),
  });
  return createProvisioner({
    store,
    manifest,
    ...(onSwapped === undefined ? {} : { onSwapped }),
    detectTier: async () => {
      if (e2e !== undefined) return e2e.tier;
      await mkdir(dir, { recursive: true });
      return detectHostTier({
        log,
        store: {
          load: async () => JSON.parse(await readFile(detectionFile, "utf8")),
          save: (detection) => writeFile(detectionFile, JSON.stringify(detection)),
        },
      });
    },
  });
};
