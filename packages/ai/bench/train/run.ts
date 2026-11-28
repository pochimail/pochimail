// Dev only: fits the decision heads on the synthetic corpus with the real embedder and writes the weights.
//   POCHIMAIL_EMBEDDING_MODEL_DIR=<multilingual-e5-small folder> node bench/train/run.ts src/heads/heads-1.json
// Then `biome check --write src/heads` and put the printed hash in `bundledHeads` (src/manifest.ts); formatting never changes it.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createEmbedder } from "../../src/embeddings/embedder.ts";
import { loadTransformersExtractor } from "../../src/embeddings/transformers-extractor.ts";
import { buildCorpus } from "./corpus.ts";
import { evaluateHeads } from "./evaluate.ts";
import { toSamples, trainHeads } from "./train.ts";

const SEED = 20261128;
const dir = process.env.POCHIMAIL_EMBEDDING_MODEL_DIR;
const out = process.argv[2];
if (!dir || !out) throw new Error("Set POCHIMAIL_EMBEDDING_MODEL_DIR and pass the output path");
const embedder = createEmbedder({ load: loadTransformersExtractor, modelDir: async () => dir });
const train = await toSamples(embedder, buildCorpus(SEED, 200));
const held = await toSamples(embedder, buildCorpus(SEED + 1, 60));
const options = {
  embedderId: "multilingual-e5-small",
  dimensions: embedder.dimensions,
  precisionTarget: 0.95,
};
const weights = trainHeads(train, held, options);
writeFileSync(out, `${JSON.stringify(weights)}\n`);
const report = await evaluateHeads({
  embedder,
  embedderId: options.embedderId,
  weights,
  corpus: buildCorpus(SEED + 2, 60),
  seed: SEED + 2,
});
writeFileSync(out.replace(/\.json$/, ".eval.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log("sha256", createHash("sha256").update(JSON.stringify(weights)).digest("hex"));
console.log(`temperature ${weights.temperature}`, weights.thresholds);
