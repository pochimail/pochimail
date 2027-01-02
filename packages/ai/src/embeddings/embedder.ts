import { AiUnavailable } from "@pochimail/classification/errors";
import type { AiError, Embedder } from "@pochimail/classification/ports/classifier";
import type { AsyncResult } from "@pochimail/kernel/common";
import { Cancelled } from "@pochimail/kernel/errors";
import { createLimiter } from "@pochimail/kernel/limiter";
import { err, ok } from "@pochimail/kernel/result";
import type { FeatureExtractor, LoadExtractor } from "./feature-extractor.ts";

interface EmbedderOptions {
  load: LoadExtractor;
  modelDir: () => Promise<string | undefined>;
  batchSize?: number;
  concurrency?: number;
}

export const EMBEDDING_DIMENSIONS = 384;
export const MAX_INPUT_CHARS = 1000;
const PREFIX = "query: ";

export const createEmbedder = (options: EmbedderOptions): Embedder => {
  const batchSize = options.batchSize ?? 16;
  const limiter = createLimiter(options.concurrency ?? 1);
  let extractor: Promise<FeatureExtractor | undefined> | undefined;

  const load = (): Promise<FeatureExtractor | undefined> => {
    extractor ??= (async () => {
      const dir = await options.modelDir();
      if (dir === undefined) return undefined;
      try {
        return await options.load(dir);
      } catch {
        return undefined;
      }
    })().then((loaded) => {
      if (loaded === undefined) extractor = undefined;
      return loaded;
    });
    return extractor;
  };

  return {
    dimensions: EMBEDDING_DIMENSIONS,
    async embed(texts, signal): AsyncResult<readonly Float32Array[], AiError> {
      if (signal.aborted) return err(new Cancelled());
      const loaded = await load();
      if (loaded === undefined) return err(new AiUnavailable());
      const inputs = texts.map((text) => PREFIX + text.slice(0, MAX_INPUT_CHARS));
      const vectors: Float32Array[] = [];
      for (let from = 0; from < inputs.length; from += batchSize) {
        const ran = await limiter
          .run(signal, () => loaded.extract(inputs.slice(from, from + batchSize)))
          .catch(() => undefined);
        if (ran === undefined) {
          extractor = undefined;
          void loaded.dispose().catch(() => {});
          return err(new AiUnavailable());
        }
        if (!ran.ok || signal.aborted) return err(new Cancelled());
        vectors.push(...ran.value);
      }
      return ok(vectors);
    },
  };
};
