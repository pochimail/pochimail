import type { ModelTransport } from "@pochimail/ai/downloader";
import { type ModelManifest, manifestSchema } from "@pochimail/ai/manifest";
import type { Tier } from "@pochimail/ai/tiers";
import { err, ok } from "@pochimail/kernel/result";
import { e2eSeam } from "../shared/e2e-seam.ts";

/** The real-mode E2E's models: a tiny manifest fetched from the fake model host a test started, and a fixed tier so no hardware probe runs. Undefined in every other build. */
export const e2eModels = (
  env: Readonly<Record<string, string | undefined>>,
):
  | { readonly manifest: ModelManifest; readonly transport: ModelTransport; readonly tier: Tier }
  | undefined => {
  const models = e2eSeam(env)?.models;
  if (models === undefined) return undefined;
  return {
    manifest: manifestSchema.parse(models.manifest),
    tier: "T0",
    transport: async ({ url, rangeStart, signal }) => {
      try {
        const response = await fetch(`${models.origin}${new URL(url).pathname}`, {
          headers: { range: `bytes=${rangeStart}-` },
          ...(signal === undefined ? {} : { signal }),
        });
        const contentRange = response.headers.get("content-range");
        return ok({
          status: response.status,
          ...(contentRange === null ? {} : { contentRange }),
          body: (response.body ?? []) as AsyncIterable<Uint8Array>,
        });
      } catch {
        return err(signal?.aborted === true ? "cancelled" : "unreachable");
      }
    },
  };
};
