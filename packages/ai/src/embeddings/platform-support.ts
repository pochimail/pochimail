import type { ModelManifest } from "../manifest.ts";

// ONNX Runtime ships no binary for Intel macOS, so embeddings cannot run there.
export const supportsEmbeddings = (platform: string, arch: string): boolean =>
  !(platform === "darwin" && arch === "x64");

// A model this machine cannot run is never downloaded.
export const runnableModels = (
  { models }: ModelManifest,
  platform: string,
  arch: string,
): ModelManifest => ({
  models: models.filter(
    (model) => model.role !== "embedding" || supportsEmbeddings(platform, arch),
  ),
});
