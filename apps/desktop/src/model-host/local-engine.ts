import { access } from "node:fs/promises";
import { availableMemory } from "node:process";
import { createEmbedder } from "@pochimail/ai/embeddings/embedder";
import { loadTransformersExtractor } from "@pochimail/ai/embeddings/transformers-extractor";
import { loadBundledHeads } from "@pochimail/ai/heads/bundled-heads";
import { createHeadsClassifier } from "@pochimail/ai/heads/heads";
import { createLlamaRuntime } from "@pochimail/ai/llm/llama-runtime";
import { createLlmProvider } from "@pochimail/ai/llm/llm-provider";
import { bundledHeads } from "@pochimail/ai/manifest";
import { createLayeredClassifier } from "@pochimail/classification/rules/layered-classifier";
import {
  createRulesClassifier,
  RULES_UNSURE_REASON,
} from "@pochimail/classification/rules/rules-classifier";
import type { ModelHostEngine } from "./serve.ts";

/** Where the model files are. Until the downloader lands (#281) the owner points the host at them. */
export interface ModelPaths {
  /** A GGUF file for the generative model; a function when the file only exists after the download. */
  readonly llmModel: string | undefined | (() => string | undefined);
  /** A folder with multilingual-e5-small in Transformers.js layout. */
  readonly embeddingModelDir: string | undefined | (() => string | undefined);
}

/** The idle model is unloaded when less than this is free (a loaded model is several GB). */
const LOW_MEMORY_BYTES = 256 * 1024 * 1024;
const MEMORY_CHECK_MS = 30_000;

type Path = ModelPaths["llmModel"];

/** `undefined` when the path is not set or nothing is there: the provider then answers `unavailable`. */
const present = (where: Path) => async (): Promise<string | undefined> => {
  const path = typeof where === "function" ? where() : where;
  if (path === undefined) return undefined;
  try {
    await access(path);
    return path;
  } catch {
    return undefined;
  }
};

/**
 * The real generative model and embedder. Nothing loads until the first request. The classifier is the rules layer
 * (headers and sender class), then the decision heads once the embedding model is on disk, with a low-confidence `personal` for what neither decides. The LLM layer is not composed yet.
 */
export const createLocalEngine = (
  paths: ModelPaths,
): ModelHostEngine & { readonly unloadLlm: () => Promise<boolean> } => {
  const llm = createLlmProvider({
    runtime: createLlamaRuntime(),
    modelPath: present(paths.llmModel),
  });
  const embedder = createEmbedder({
    load: loadTransformersExtractor,
    modelDir: present(paths.embeddingModelDir),
  });
  setInterval(() => {
    if (availableMemory() < LOW_MEMORY_BYTES) void llm.unload();
  }, MEMORY_CHECK_MS).unref();
  // Rules first (no model), then the decision heads on the embedding; what neither decides gets the unsure fallback.
  const weights = loadBundledHeads();
  const heads =
    weights === undefined
      ? []
      : [createHeadsClassifier({ embedder, embedderId: bundledHeads.embedderId, weights })];
  const classifier = createLayeredClassifier([createRulesClassifier(), ...heads], {
    category: "personal",
    confidence: 0.3,
    reason: RULES_UNSURE_REASON,
  });
  return { classifier, llm, embedder, unloadLlm: () => llm.unload() };
};
