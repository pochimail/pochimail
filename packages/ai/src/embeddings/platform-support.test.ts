// Guards: an Intel Mac downloading a model it cannot run, or another machine losing its embedding model.
import { describe, expect, it } from "vitest";
import { bundledManifest } from "../manifest.ts";
import { runnableModels } from "./platform-support.ts";

describe("models a machine can run", () => {
  it.each([
    ["darwin", "arm64", true],
    ["win32", "x64", true],
    ["linux", "x64", true],
    ["darwin", "x64", false],
  ])("on %s %s, embeddings: %s", (platform, arch, embeddings) => {
    const roles = runnableModels(bundledManifest, platform, arch).models.map((m) => m.role);
    expect(roles.includes("embedding")).toBe(embeddings);
    expect(roles).toContain("generative");
  });
});
