import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createEmbedder } from "../../src/embeddings/embedder.ts";
import { loadTransformersExtractor } from "../../src/embeddings/transformers-extractor.ts";
import { loadBundledHeads } from "../../src/heads/bundled-heads.ts";
import { bundledHeads } from "../../src/manifest.ts";
import { buildCorpus } from "./corpus.ts";
import { evaluateHeads, type HeadsEval, headsEvalSchema } from "./evaluate.ts";

const baseline = headsEvalSchema.parse(
  JSON.parse(readFileSync(new URL("../../src/heads/heads-1.eval.json", import.meta.url), "utf8")),
);
const TOLERANCE = 0.02;
const ECE_BOUND = 0.08;

/** What fell below the baseline: any group's precision, recall or answered share, or the calibration error. */
export const regressions = (current: HeadsEval, base: HeadsEval): string[] => [
  ...base.groups.flatMap((b) => {
    const c = current.groups.find((g) => g.type === b.type && g.language === b.language);
    return (["precision", "recall", "answered"] as const)
      .filter((m) => (c?.[m] ?? 0) < b[m] - TOLERANCE)
      .map((m) => `${b.type}/${b.language} ${m} ${b[m]} -> ${c?.[m] ?? 0}`);
  }),
  ...(current.ece > ECE_BOUND ? [`ece ${current.ece} above ${ECE_BOUND}`] : []),
];

describe("heads eval baseline", () => {
  // Guards: weights that changed without the manifest entry (or a tampered file) being used.
  it("the bundled weights hash to the manifest's entry and belong to its embedder", () => {
    const weights = loadBundledHeads();
    expect(weights?.embedderId).toBe(bundledHeads.embedderId);
    expect(loadBundledHeads({ ...weights, temperature: 2 })).toBeUndefined();
  });

  // Guards: a gate that cannot fail, or that fails on noise.
  it("a drop in any language's precision fails the comparison, noise does not", () => {
    const g = baseline.groups.map((x, i) => (i === 0 ? { ...x, precision: x.precision - 0.1 } : x));
    expect(regressions({ ...baseline, groups: g }, baseline)).toHaveLength(1);
    const noise = baseline.groups.map((x) => ({ ...x, precision: x.precision - 0.01 }));
    expect(regressions({ ...baseline, groups: noise }, baseline)).toEqual([]);
    expect(regressions({ ...baseline, ece: 0.5 }, baseline)).toHaveLength(1);
  });

  // Guards: a baseline that already misses the stated targets.
  it("the committed baseline meets the targets for every type and language", () => {
    expect(baseline.groups).toHaveLength(15);
    for (const g of baseline.groups) {
      expect(g.precision, `${g.type}/${g.language}`).toBeGreaterThanOrEqual(0.95);
      expect(g.answered, `${g.type}/${g.language}`).toBeGreaterThanOrEqual(0.8);
    }
    expect(baseline.ece).toBeLessThan(ECE_BOUND);
  });
});

// Opt-in like the other real-model tests: the CI machine has no model. Recomputes the baseline with the real embedder.
const modelDir = process.env.POCHIMAIL_EMBEDDING_MODEL_DIR;
describe.skipIf(modelDir === undefined)("heads on the real embedder", () => {
  // Guards: weights and embedder drifting apart, which the stand-in embedder cannot show.
  it("matches the committed baseline", async () => {
    const weights = loadBundledHeads();
    if (weights === undefined) throw new Error("bundled weights");
    const embedder = createEmbedder({
      load: loadTransformersExtractor,
      modelDir: async () => modelDir,
    });
    const current = await evaluateHeads({
      embedder,
      embedderId: bundledHeads.embedderId,
      weights,
      corpus: buildCorpus(baseline.seed, 60),
      seed: baseline.seed,
    });
    expect(regressions(current, baseline)).toEqual([]);
  }, 300_000);
});
