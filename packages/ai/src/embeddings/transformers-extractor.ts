import { basename, dirname } from "node:path";
import type { LoadExtractor } from "./feature-extractor.ts";

export const loadTransformersExtractor: LoadExtractor = async (modelDir) => {
  const { env, pipeline } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = dirname(modelDir);
  const extractor = await pipeline("feature-extraction", basename(modelDir), {
    dtype: "q8",
    device: "cpu",
  });
  return {
    async extract(texts) {
      const vectors: Float32Array[] = [];
      for (const text of texts) {
        const out = await extractor(text, { pooling: "mean", normalize: true });
        vectors.push(Float32Array.from(out.data as Float32Array));
      }
      return vectors;
    },
    async dispose() {
      await extractor.dispose();
    },
  };
};
