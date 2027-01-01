import { realpath, rm } from "node:fs/promises";
import { join } from "node:path";
import { causeName } from "#shared/cause-name.ts";
import { log } from "./log.ts";

// What releases up to 1.1.0 downloaded for a generative model, which nothing loads any more.
const RETIRED: readonly (readonly [parent: string, name: string])[] = [
  ["", "qwen3.5-2b"],
  ["", "gemma-4-e4b-it"],
  [".partial", "aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223.part"],
  [".partial", "85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87.part"],
];

const isMissing = (cause: unknown): boolean =>
  cause instanceof Error && "code" in cause && cause.code === "ENOENT";

export const removeRetiredModels = async (dir: string): Promise<void> => {
  for (const [parent, name] of RETIRED) {
    try {
      // A parent that links elsewhere would take the delete outside the models folder.
      const real = await realpath(join(dir, parent));
      if (real !== join(await realpath(dir), parent)) continue;
      // rm removes a link itself, never what it points to.
      await rm(join(real, name), { recursive: true, force: true });
    } catch (cause) {
      if (!isMissing(cause)) log.error(`old model not removed (${causeName(cause)})`);
    }
  }
};
