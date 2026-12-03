import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dependentsInProduction } from "./production-closure.ts";
import { sourceBuildOnly } from "./source-build-only.ts";

const lockfile = readFileSync(
  join(import.meta.dirname, "..", "..", "..", "pnpm-lock.yaml"),
  "utf8",
);
const strays = (text: string): string[] => {
  const reached = dependentsInProduction(text, "apps/desktop", "cmake-js");
  return sourceBuildOnly.filter((name) => name !== "cmake-js" && reached.has(name));
};

describe("source-build-only packages", () => {
  // Guards: a new production path to cmake-js or tar, which the packaging config would exclude from app.asar while the app still loads it.
  it("are reached in production only through node-llama-cpp and cmake-js", () => {
    const reached = dependentsInProduction(lockfile, "apps/desktop", "cmake-js");
    expect([...(reached.get("cmake-js") ?? [])]).toEqual(["node-llama-cpp"]);
    expect(strays(lockfile)).toEqual([]);
  });

  // Guards: a closure walk that finds nothing and so passes for any lockfile.
  it("finds a second path to tar", () => {
    const withExtraPath = [
      "---",
      "importers:",
      "  apps/desktop:",
      "    dependencies:",
      "      node-llama-cpp:",
      "        specifier: 1.0.0",
      "        version: 1.0.0",
      "      other:",
      "        specifier: 1.0.0",
      "        version: 1.0.0",
      "snapshots:",
      "  node-llama-cpp@1.0.0:",
      "    dependencies:",
      "      cmake-js: 1.0.0",
      "  cmake-js@1.0.0:",
      "    dependencies:",
      "      tar: 1.0.0",
      "  other@1.0.0:",
      "    dependencies:",
      "      tar: 1.0.0",
      "  tar@1.0.0: {}",
    ].join("\n");
    expect(strays(withExtraPath)).toEqual(["tar"]);
  });
});
