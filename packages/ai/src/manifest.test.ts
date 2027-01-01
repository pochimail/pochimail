import { describe, expect, it } from "vitest";
import { bundledManifest, manifestSchema, modelsToUse } from "./manifest.ts";

const sha = "a".repeat(64);
const commit = "b".repeat(40);
const entry = (url: string, overrides: Record<string, unknown> = {}) => ({
  id: "m",
  tiers: ["T0"],
  name: "Test model",
  publisher: "Test",
  license: "MIT",
  files: [{ name: "m.bin", url, bytes: 1, sha256: sha }],
  ...overrides,
});
const accepts = (model: unknown) => manifestSchema.safeParse({ models: [model] }).success;

describe("model manifest", () => {
  // Guards: a model URL off huggingface.co, unpinned, or on http reaching the downloader.
  it("accepts only https huggingface.co URLs pinned to a commit", () => {
    expect(accepts(entry(`https://huggingface.co/o/r/resolve/${commit}/m.bin`))).toBe(true);
    for (const url of [
      `https://example.com/o/r/resolve/${commit}/m.bin`,
      `http://huggingface.co/o/r/resolve/${commit}/m.bin`,
      `https://us.aws.cdn.hf.co/o/r/resolve/${commit}/m.bin`,
      "https://huggingface.co/o/r/resolve/main/m.bin",
      `https://huggingface.co/o/r/resolve/${commit}/m.bin?download=true`,
      `https://user@huggingface.co/o/r/resolve/${commit}/m.bin`,
      "not a url",
    ])
      expect(accepts(entry(url))).toBe(false);
  });

  // Guards: a file name that escapes the models folder, or a bad hash, passing validation.
  it("rejects path traversal and malformed hashes", () => {
    const url = `https://huggingface.co/o/r/resolve/${commit}/m.bin`;
    const file = { name: "m.bin", url, bytes: 1, sha256: sha };
    expect(accepts(entry(url, { files: [{ ...file, name: "../m.bin" }] }))).toBe(false);
    expect(accepts(entry(url, { files: [{ ...file, name: "/etc/m.bin" }] }))).toBe(false);
    expect(accepts(entry(url, { files: [{ ...file, sha256: "ABC" }] }))).toBe(false);
  });

  // Guards: duplicate ids shadowing a model.
  it("keeps ids unique", () => {
    const url = `https://huggingface.co/o/r/resolve/${commit}/m.bin`;
    expect(manifestSchema.safeParse({ models: [entry(url), entry(url)] }).success).toBe(false);
  });

  // Guards: two files with one hash sharing a partial file, so one download never reaches its own path.
  it("rejects a hash used by two files", () => {
    const url = `https://huggingface.co/o/r/resolve/${commit}/m.bin`;
    const second = { name: "n.bin", url, bytes: 1, sha256: sha };
    const first = entry(url).files;
    expect(accepts(entry(url, { files: [...first, second] }))).toBe(false);
    expect(
      manifestSchema.safeParse({ models: [entry(url), entry(url, { id: "n" })] }).success,
    ).toBe(false);
  });

  // Guards: a model nothing uses being downloaded again.
  it("downloads only the sorting model, on every tier", () => {
    for (const tier of ["T0", "T1", "T2"] as const)
      expect(modelsToUse(bundledManifest, tier).map((model) => model.id)).toEqual([
        "multilingual-e5-small",
      ]);
  });
});
