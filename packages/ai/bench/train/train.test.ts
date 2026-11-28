import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { live } from "@pochimail/classification/testing/samples";
import { unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import { createHeadsClassifier } from "../../src/heads/heads.ts";
import { buildCorpus, CORPUS_LANGUAGES } from "./corpus.ts";
import { createHashingEmbedder } from "./hashing-embedder.ts";
import { expectedCalibrationError, fit, fitTemperature, toSamples, trainHeads } from "./train.ts";

const SEED = 20261128;
const ECE_BOUND = 0.08;
const embedder = createHashingEmbedder();
const options = {
  embedderId: "hashing-128",
  dimensions: embedder.dimensions,
  precisionTarget: 0.95,
};

const fit1 = async () => {
  const train = await toSamples(embedder, buildCorpus(SEED, 40));
  const held = await toSamples(embedder, buildCorpus(SEED + 1, 20));
  return { train, held, weights: trainHeads(train, held, options) };
};

let cached: ReturnType<typeof fit1> | undefined;
const fitted = () => {
  cached ??= fit1();
  return cached;
};

// Training is the slow part: once per run, and a generous limit for a loaded CI machine.
describe("decision heads", { timeout: 120_000 }, () => {
  // Guards: training that depends on anything but the seed (two runs, different weights).
  it("training twice with the same seed gives the same weights", async () => {
    const [a, b] = [await fitted(), await fit1()];
    expect(JSON.stringify(a.weights)).toBe(JSON.stringify(b.weights));
  });

  // Guards: an over-confident head that Autopilot would trust; and a calibration test that cannot fail.
  it("the calibrated head is within the ECE bound and a mis-scaled temperature is not", async () => {
    const { held, weights } = await fitted();
    expect(expectedCalibrationError(weights, held, weights.temperature)).toBeLessThan(ECE_BOUND);
    expect(expectedCalibrationError(weights, held, weights.temperature * 50)).toBeGreaterThan(
      ECE_BOUND,
    );
    expect(fitTemperature(fit(held), held)).toBeGreaterThan(0);
  });

  // Guards: a language or type the head quietly gets wrong, hidden by the average.
  it("per type and language, what the head answers is right and most of it is answered", async () => {
    const { weights } = await fitted();
    const test = buildCorpus(SEED + 2, 20);
    const heads = createHeadsClassifier({ embedder, embedderId: options.embedderId, weights });
    const answers = unwrap(
      await heads.classify(
        test.map((e, i) => ({
          id: `m${i}`,
          accountId: "a",
          threadId: "t",
          from: e.from,
          to: [],
          subject: e.subject,
          snippet: e.snippet,
          receivedAt: "2026-11-01T00:00:00Z",
          hasListUnsubscribe: e.hasListUnsubscribe,
          opened: false,
        })) as never,
        live(),
      ),
    );
    const byId = new Map<string, string>(answers.map((a) => [a.messageId, a.category]));
    for (const type of EMAIL_TYPES)
      for (const language of CORPUS_LANGUAGES) {
        const mine = test
          .map((e, i) => ({ e, got: byId.get(`m${i}`) }))
          .filter((x) => x.e.type === type && x.e.language === language);
        const answered = mine.filter((x) => x.got !== undefined);
        expect(
          answered.filter((x) => x.got === type).length / Math.max(answered.length, 1),
          `${type}/${language} precision`,
        ).toBeGreaterThanOrEqual(0.95);
        expect(
          answered.length / mine.length,
          `${type}/${language} answered`,
        ).toBeGreaterThanOrEqual(0.8);
      }
  });

  // Guards: a head fitted on one embedding model reading vectors of another.
  it("weights of another embedder are unavailable, not guessed with", async () => {
    const { weights } = await fitted();
    const heads = createHeadsClassifier({ embedder, embedderId: "other", weights });
    expect((await heads.classify([], live())).ok).toBe(false);
  });

  // Guards: AGENTS.md §16: a real address or name in the committed corpus.
  it("the corpus holds only reserved example domains", () => {
    for (const e of buildCorpus(SEED, 5))
      expect(e.from, e.from).toMatch(/@([\w-]+\.)*example\.(com|net|org|jp)$/);
  });

  // Guards: a corpus that changes between runs, which would make the eval baseline meaningless.
  it("the corpus is the same for the same seed and differs for another", () => {
    expect(buildCorpus(SEED, 3)).toEqual(buildCorpus(SEED, 3));
    expect(buildCorpus(SEED, 3)).not.toEqual(buildCorpus(SEED + 1, 3));
  });
});
