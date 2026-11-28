import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import type { Embedder } from "@pochimail/classification/ports/classifier";
import { unwrap } from "@pochimail/kernel/result";
import { z } from "zod";
import type { HeadWeights } from "../../src/heads/head-weights.ts";
import { createHeadsClassifier } from "../../src/heads/heads.ts";
import { CORPUS_LANGUAGES, type CorpusEmail } from "./corpus.ts";
import { expectedCalibrationError, toSamples } from "./train.ts";

export const headsEvalSchema = z.object({
  schemaVersion: z.literal(1),
  embedderId: z.string(),
  seed: z.int(),
  ece: z.number(),
  groups: z.array(
    z.object({
      type: z.enum(EMAIL_TYPES),
      language: z.enum(CORPUS_LANGUAGES),
      support: z.int(),
      /** Share of the group the heads answered; the rest falls to the next layer. */
      answered: z.number(),
      /** Of what was answered as this type, the share that is right. */
      precision: z.number(),
      /** Of the whole group, the share answered correctly. */
      recall: z.number(),
    }),
  ),
});
export type HeadsEval = z.infer<typeof headsEvalSchema>;

const round = (n: number) => Math.round(n * 1e4) / 1e4;

/** Scores the heads on a held-out corpus: per type and language, plus the calibration error of the whole. */
export async function evaluateHeads(options: {
  readonly embedder: Embedder;
  readonly embedderId: string;
  readonly weights: HeadWeights;
  readonly corpus: readonly CorpusEmail[];
  readonly seed: number;
}): Promise<HeadsEval> {
  const { embedder, weights, corpus } = options;
  const heads = createHeadsClassifier({ embedder, embedderId: options.embedderId, weights });
  const answers = unwrap(
    await heads.classify(
      corpus.map((e, i) => ({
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
      new AbortController().signal,
    ),
  );
  const got = new Map<string, EmailType>(answers.map((a) => [a.messageId, a.category]));
  const groups = EMAIL_TYPES.flatMap((type) =>
    CORPUS_LANGUAGES.map((language) => {
      const mine = corpus
        .map((e, i) => ({ e, got: got.get(`m${i}`) }))
        .filter((x) => x.e.type === type && x.e.language === language);
      const answeredAsType = corpus.filter(
        (e, i) => e.language === language && got.get(`m${i}`) === type,
      );
      const right = mine.filter((x) => x.got === type).length;
      return {
        type,
        language,
        support: mine.length,
        answered: round(mine.filter((x) => x.got !== undefined).length / Math.max(mine.length, 1)),
        precision: round(right / Math.max(answeredAsType.length, 1)),
        recall: round(right / Math.max(mine.length, 1)),
      };
    }),
  );
  const samples = await toSamples(embedder, corpus);
  return {
    schemaVersion: 1,
    embedderId: options.embedderId,
    seed: options.seed,
    ece: round(expectedCalibrationError(weights, samples, weights.temperature)),
    groups,
  };
}
