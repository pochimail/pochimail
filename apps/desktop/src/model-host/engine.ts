import { createCachingClassifier } from "@pochimail/ai/cache";
import { demoScale } from "../shared/demo.ts";
import type { ModelHostEngine } from "./serve.ts";

const UNLOAD_RETRY_MS = 1_000;
const UNLOAD_TRIES = 60;

/** A model in use cannot be freed mid-request: try again until the engine is idle, so the next request loads the new file. */
const dropLoadedModel = async (unload: () => Promise<boolean>): Promise<void> => {
  for (let tries = 0; tries < UNLOAD_TRIES && !(await unload()); tries += 1)
    await new Promise((resolve) => setTimeout(resolve, UNLOAD_RETRY_MS));
};

/**
 * Demo (dev/E2E) fixture stubs from `@pochimail/testing`, or the local engine: the rules classifier always answers, and
 * the models answer once their paths are set (until then they are `unavailable`).
 */
export const loadEngine = async (env: {
  POCHIMAIL_DEMO?: string | undefined;
  POCHIMAIL_LLM_MODEL?: string | undefined;
  POCHIMAIL_EMBEDDING_MODEL_DIR?: string | undefined;
  /** Where main keeps the downloaded models; set in a user install, absent when the owner points at files by hand. */
  POCHIMAIL_MODELS_DIR?: string | undefined;
  /** The real-mode E2E's fake servers; only an E2E build reads it. */
  POCHIMAIL_E2E_SEAM?: string | undefined;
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
  if (env.POCHIMAIL_MODELS_DIR !== undefined) {
    const { createProductionProvisioner } = await import("./production-provisioner.ts");
    let unload = (): Promise<boolean> => Promise.resolve(true);
    const models = createProductionProvisioner(env.POCHIMAIL_MODELS_DIR, env, () => {
      void dropLoadedModel(() => unload());
    });
    const { unloadLlm, ...engine } = createLocalEngine({
      llmModel: () => models.paths().llm,
      embeddingModelDir: () => models.paths().embeddingDir,
    });
    unload = unloadLlm;
    return { ...engine, models };
  }
  return createLocalEngine({
    llmModel: env.POCHIMAIL_LLM_MODEL,
    embeddingModelDir: env.POCHIMAIL_EMBEDDING_MODEL_DIR,
  });
};
