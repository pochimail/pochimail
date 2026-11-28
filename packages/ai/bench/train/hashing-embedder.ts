import type { Embedder } from "@pochimail/classification/ports/classifier";
import { ok } from "@pochimail/kernel/result";

/**
 * A deterministic stand-in for the real embedding model: hashed character trigrams and words, normalised. It reads
 * every script (a trigram of Japanese is a trigram) so the training pipeline can be tested without model files.
 * Weights fitted on it are never shipped: the real weights are fitted on multilingual-e5-small.
 */
const bump = (v: Float32Array, at: number, by: number) => {
  v[at] = (v[at] ?? 0) + by;
};

export function createHashingEmbedder(dimensions = 128): Embedder {
  const slot = (token: string) => {
    let h = 2166136261;
    for (const ch of token) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16777619) >>> 0;
    return h % dimensions;
  };
  return {
    dimensions,
    async embed(texts) {
      return ok(
        texts.map((text) => {
          const v = new Float32Array(dimensions);
          const chars = [...text.toLowerCase()];
          for (let i = 0; i + 3 <= chars.length; i++)
            bump(v, slot(chars.slice(i, i + 3).join("")), 1);
          for (const word of text.toLowerCase().split(/\s+/))
            if (word) bump(v, slot(`w:${word}`), 2);
          const norm = Math.hypot(...v) || 1;
          return v.map((x) => x / norm);
        }),
      );
    },
  };
}
