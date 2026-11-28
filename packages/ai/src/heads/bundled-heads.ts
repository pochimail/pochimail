import { createHash } from "node:crypto";
import { bundledHeads } from "../manifest.ts";
import { type HeadWeights, headWeightsSchema } from "./head-weights.ts";
import weightsFile from "./heads-1.json" with { type: "json" };

/** The weights shipped with the app, or `undefined` when the file does not hash to the manifest's entry. */
export function loadBundledHeads(file: unknown = weightsFile): HeadWeights | undefined {
  const parsed = headWeightsSchema.safeParse(file);
  if (!parsed.success) return undefined;
  const digest = createHash("sha256").update(JSON.stringify(parsed.data)).digest("hex");
  return digest === bundledHeads.sha256 ? parsed.data : undefined;
}
