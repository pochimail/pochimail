import { createCachingClassifier } from "@pochimail/ai/cache";
import { demoScale } from "#shared/demo.ts";
import type { ModelHostEngine } from "./serve.ts";

declare const __POCHIMAIL_DEMO__: boolean | undefined;

const UNLOAD_RETRY_MS = 1_000;
const UNLOAD_TRIES = 60;

const dropLoadedModel = async (unload: () => Promise<boolean>): Promise<void> => {
  for (let tries = 0; tries < UNLOAD_TRIES && !(await unload()); tries += 1)
    await new Promise((resolve) => setTimeout(resolve, UNLOAD_RETRY_MS));
};

export const loadEngine = async (env: {
  POCHIMAIL_DEMO?: string | undefined;
  POCHIMAIL_LLM_MODEL?: string | undefined;
  POCHIMAIL_EMBEDDING_MODEL_DIR?: string | undefined;
  POCHIMAIL_MODELS_DIR?: string | undefined;
  POCHIMAIL_E2E_SEAM?: string | undefined;
}): Promise<ModelHostEngine | undefined> => {
  // Release builds replace the flag with false, which drops the fixture engine.
  const scale =
    typeof __POCHIMAIL_DEMO__ === "undefined" || __POCHIMAIL_DEMO__
      ? demoScale(env.POCHIMAIL_DEMO)
      : undefined;
  if (scale !== undefined) {
    const { createFixtureEngine } = await import("./fixture-engine.ts");
    const engine = createFixtureEngine(scale);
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
