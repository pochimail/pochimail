import { z } from "zod";
import { type Tier, tierSchema } from "./tiers.ts";

const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/);

const sourceUrlSchema = z.string().refine((value) => {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.host === "huggingface.co" &&
      url.username === "" &&
      url.search === "" &&
      url.hash === "" &&
      /^\/[\w.-]+\/[\w.-]+\/resolve\/[0-9a-f]{40}\/[\w./-]+$/.test(url.pathname)
    );
  } catch {
    return false;
  }
}, "Source must be an https huggingface.co URL pinned to a commit");

const fileSchema = z.object({
  name: z.string().regex(/^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/),
  url: sourceUrlSchema,
  bytes: z.number().int().positive(),
  sha256: sha256Schema,
});
export type ModelFile = z.infer<typeof fileSchema>;

const modelSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9.-]*$/),
  tiers: z.array(tierSchema).min(1),
  name: z.string().min(1),
  publisher: z.string().min(1),
  license: z.string().min(1),
  files: z.array(fileSchema).min(1),
});
export type ModelEntry = z.infer<typeof modelSchema>;

export const manifestSchema = z
  .object({ models: z.array(modelSchema).min(1) })
  .refine((manifest) => new Set(manifest.models.map((m) => m.id)).size === manifest.models.length, {
    message: "Model ids must be unique",
  })
  .refine(
    (manifest) => {
      const hashes = manifest.models.flatMap((m) => m.files.map((file) => file.sha256));
      return new Set(hashes).size === hashes.length;
    },
    { message: "File hashes must be unique: downloads are one job per hash (partial file name)" },
  );
export type ModelManifest = z.infer<typeof manifestSchema>;

export const bundledHeads = {
  file: "src/heads/heads-1.json",
  embedderId: "multilingual-e5-small",
  sha256: "c0326d1f23c3532b5d4ad049b160103d42535a13edadfe7b4e4a6936ee38f941",
} as const;

const bundled = {
  models: [
    {
      id: "multilingual-e5-small",
      tiers: ["T0", "T1", "T2"],
      name: "Multilingual E5 Small",
      publisher: "Microsoft",
      license: "MIT",
      files: [
        {
          name: "config.json",
          url: "https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/config.json",
          bytes: 658,
          sha256: "cb99455288675345e1a4f411438d5d0adbba5fbd3a67ea4fb03c015433b996c1",
        },
        {
          name: "special_tokens_map.json",
          url: "https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/special_tokens_map.json",
          bytes: 167,
          sha256: "d05497f1da52c5e09554c0cd874037a083e1dc1b9cfd48034d1c717f1afc07a7",
        },
        {
          name: "tokenizer_config.json",
          url: "https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/tokenizer_config.json",
          bytes: 443,
          sha256: "a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b",
        },
        {
          name: "tokenizer.json",
          url: "https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/tokenizer.json",
          bytes: 17082730,
          sha256: "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
        },
        {
          name: "onnx/model_quantized.onnx",
          url: "https://huggingface.co/Xenova/multilingual-e5-small/resolve/761b726dd34fb83930e26aab4e9ac3899aa1fa78/onnx/model_quantized.onnx",
          bytes: 118308185,
          sha256: "f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193",
        },
      ],
    },
  ],
} satisfies z.input<typeof manifestSchema>;

export const bundledManifest: ModelManifest = manifestSchema.parse(bundled);

export const modelsToUse = (manifest: ModelManifest, tier: Tier): readonly ModelEntry[] =>
  manifest.models.filter((model) => model.tiers.includes(tier));
