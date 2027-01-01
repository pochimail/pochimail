// Guards: an upgrade that keeps gigabytes of unused models, deletes anything else, follows a link out of the folder, or stops the app when a delete fails.
import { access, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProductionProvisioner } from "./production-provisioner.ts";
import { removeRetiredModels } from "./retired-models.ts";

const smallPart = ".partial/aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223.part";
const bigPart = ".partial/85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87.part";
const retired = [
  "qwen3.5-2b/Qwen3.5-2B-Q4_K_M.gguf",
  "gemma-4-e4b-it/gemma-4-E4B-it-Q4_K_M.gguf",
  smallPart,
  bigPart,
];
const kept = ["multilingual-e5-small/config.json", ".partial/other.part", "hardware.json"];

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

const folder = async (files: readonly string[] = []) => {
  const dir = await mkdtemp(join(tmpdir(), "pochimail-retired-"));
  dirs.push(dir);
  for (const file of files) {
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await writeFile(join(dir, file), "x");
  }
  return dir;
};

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

describe("removeRetiredModels", () => {
  it("deletes the retired models and their partial downloads when the model host starts", async () => {
    const dir = await folder([...retired, ...kept]);
    createProductionProvisioner(dir);
    await vi.waitFor(async () => {
      for (const file of retired) expect(await exists(join(dir, file))).toBe(false);
    });
    for (const file of kept) expect(await exists(join(dir, file))).toBe(true);
  });

  it("removes a linked model folder without touching what it points to", async () => {
    const outside = await folder(["model.gguf"]);
    const dir = await folder();
    await symlink(outside, join(dir, "qwen3.5-2b"), "junction");
    await removeRetiredModels(dir);
    expect(await exists(join(dir, "qwen3.5-2b"))).toBe(false);
    expect(await exists(join(outside, "model.gguf"))).toBe(true);
  });

  it("deletes nothing through a linked partial folder", async () => {
    const name = smallPart.slice(".partial/".length);
    const outside = await folder([name]);
    const dir = await folder();
    await symlink(outside, join(dir, ".partial"), "junction");
    await removeRetiredModels(dir);
    expect(await exists(join(outside, name))).toBe(true);
  });

  it("resolves when a delete fails, after trying the others, and when there is no folder", async () => {
    const dir = await folder(["qwen3.5-2b/model.gguf", ".partial"]);
    await expect(removeRetiredModels(dir)).resolves.toBeUndefined();
    expect(await exists(join(dir, "qwen3.5-2b"))).toBe(false);
    await expect(removeRetiredModels(join(dir, "absent"))).resolves.toBeUndefined();
  });
});
