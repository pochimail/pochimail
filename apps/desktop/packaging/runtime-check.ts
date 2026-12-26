import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { supportsEmbeddings } from "@pochimail/ai/embeddings/platform-support";

const RUNTIMES = ["onnx", "transformers", "llama"] as const;

export const checkRuntimesOutput = (output: string, platform: string, arch: string): string[] => {
  const embeddings = supportsEmbeddings(platform, arch);
  const expected = embeddings ? RUNTIMES : (["llama"] as const);
  const line = output.split("\n").find((l) => l.startsWith("smoke:runtimes "));
  if (line === undefined)
    throw new Error(`The packaged app printed no runtime result. Output: ${output}`);
  const proof = JSON.parse(line.slice("smoke:runtimes ".length)) as Record<
    string,
    { ok?: boolean; detail?: string; error?: string } | undefined
  > & { error?: string };
  if (proof.error !== undefined) throw new Error(`Runtime proof failed: ${proof.error}`);
  const failed = expected.filter((name) => proof[name]?.ok !== true);
  if (failed.length > 0)
    throw new Error(
      `Runtime proof failed: ${failed.map((name) => `${name}: ${proof[name]?.error ?? "missing"}`).join("; ")}`,
    );
  const loaded = expected.map((name) => `${name}: ${proof[name]?.detail}`);
  return embeddings
    ? loaded
    : [...loaded, "onnx, transformers: not expected on Intel macOS (no meaning-based sorting)"];
};

const onnxFolders: Record<string, string[]> = {
  "darwin-arm64": ["darwin/arm64"],
  "darwin-x64": [],
  "win32-x64": ["win32/x64"],
  "linux-x64": ["linux/x64"],
};

export const checkUnpackedRuntimes = (
  resourcesDir: string,
  platform: string,
  arch: string,
): string[] => {
  const modules = join(resourcesDir, "app.asar.unpacked", "node_modules");
  const problems: string[] = [];
  const napi = join(modules, "onnxruntime-node", "bin", "napi-v6");
  for (const folder of onnxFolders[`${platform}-${arch}`] ?? []) {
    if (!existsSync(join(napi, folder, "onnxruntime_binding.node")))
      problems.push(`onnxruntime-node ${folder} is missing from app.asar.unpacked`);
  }
  const shipped = existsSync(napi) ? readdirSync(napi) : [];
  const foreign = shipped.filter((os) => os !== platform);
  if (foreign.length > 0) problems.push(`onnxruntime-node ships ${foreign.join(", ")} too`);
  const llama = join(modules, "@node-llama-cpp");
  const bindings = existsSync(llama)
    ? readdirSync(llama).filter((pkg) => existsSync(join(llama, pkg, "bins")))
    : [];
  if (bindings.length === 0)
    problems.push("no node-llama-cpp binary package is in app.asar.unpacked");
  return problems;
};
