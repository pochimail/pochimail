import { createCachingClassifier } from "@pochimail/ai/cache";
import { demoScale } from "../shared/demo.ts";
import type { ModelHostEngine } from "./serve.ts";

/**
 * Demo (dev/E2E) fixture stubs from `@pochimail/testing`, or the local engine: the rules classifier always answers, and
 * the models answer once their paths are set (until then they are `unavailable`).
 */
export const loadEngine = async (env: {
  POCHIMAIL_DEMO?: string | undefined;
  POCHIMAIL_LLM_MODEL?: string | undefined;
  POCHIMAIL_EMBEDDING_MODEL_DIR?: string | undefined;
}): Promise<ModelHostEngine | undefined> => {
  const scale = demoScale(env.POCHIMAIL_DEMO);
  if (scale !== undefined) {
    const { createFixtureEngine } = await import("./fixture-engine.ts");
    const engine = createFixtureEngine(scale);
    // One cache per host process, in memory only: it is gone when the host exits (ADR 0014).
    const cache = createCachingClassifier(engine.classifier);
    return { ...engine, classifier: cache, clearCache: cache.clear };
  }
  const { createLocalEngine } = await import("./local-engine.ts");
  return createLocalEngine({
    llmModel: env.POCHIMAIL_LLM_MODEL,
    embeddingModelDir: env.POCHIMAIL_EMBEDDING_MODEL_DIR,
  });
};
