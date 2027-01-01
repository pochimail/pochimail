// Guards: a model from another tier offered, a delete that leaves the model in use or downloads it again, and a changed file shown as fine.
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { manifestSchema } from "@pochimail/ai/manifest";
import { createModelStore } from "@pochimail/ai/model-store";
import { egressPolicy } from "@pochimail/net/egress/allowlist";
import { createModelDownloader } from "@pochimail/net/egress/model-download";
import { createFakeModelServer } from "@pochimail/testing/fake-model-server";
import { afterEach, describe, expect, it } from "vitest";
import { createModelSignal } from "#test-support/model-state.ts";
import { createProvisioner } from "./provisioner.ts";

const commit = "d".repeat(40);
const payload = (seed: number) =>
  Uint8Array.from({ length: 50_000 }, (_u, at) => (at * 7 + seed) % 251);
const bytes = { embed: payload(1), other: payload(2) };
const urlPath = (name: string) => `/owner/repo/resolve/${commit}/${name}.bin`;
const model = (id: string, tiers: string[], name: keyof typeof bytes) => ({
  id,
  tiers,
  name: id,
  publisher: "Test",
  license: "MIT",
  files: [
    {
      name: `${name}.bin`,
      url: `https://huggingface.co${urlPath(name)}`,
      bytes: bytes[name].length,
      sha256: createHash("sha256").update(bytes[name]).digest("hex"),
    },
  ],
});
const manifest = manifestSchema.parse({
  models: [model("embed", ["T1", "T2"], "embed"), model("other", ["T0"], "other")],
});

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

const setup = async () => {
  const dir = await mkdtemp(join(tmpdir(), "pochimail-switch-"));
  dirs.push(dir);
  const server = createFakeModelServer({
    files: Object.fromEntries(Object.entries(bytes).map(([name, data]) => [urlPath(name), data])),
  });
  const store = createModelStore({
    dir,
    manifest,
    transport: createModelDownloader({
      allowlist: egressPolicy.createForModelDownloads(),
      fetch: server.fetch,
    }),
  });
  const signal = createModelSignal();
  const provisioner = createProvisioner({
    store,
    manifest,
    detectTier: async () => "T2",
    onChange: signal.onChange,
  });
  const settled = () => signal.settled(provisioner.status);
  provisioner.start();
  expect(await settled()).toBe("ready");
  return { dir, provisioner, store, settled };
};

describe("the models in use", () => {
  it("lists only the tier's models, with sizes measured on disk", async () => {
    const { provisioner } = await setup();
    const listing = await provisioner.listing();
    expect(listing.map((m) => [m.id, m.state, m.diskBytes])).toEqual([["embed", "ready", 50_000]]);
    expect(await provisioner.remove("other")).toBe(false);
  });

  it("verify reports a changed file as failed and stops using it; delete frees the bytes and does not download again", async () => {
    const { dir, provisioner, store, settled } = await setup();
    const file = join(dir, "embed", "embed.bin");
    const content = await readFile(file);
    content[0] = (content[0] ?? 0) ^ 1;
    await writeFile(file, content);
    provisioner.verify();
    expect(await settled()).toBe("failed");
    expect(provisioner.status().failure).toBe("hash-mismatch");
    expect(provisioner.paths().embeddingDir).toBeUndefined();
    expect((await provisioner.listing())[0]?.state).toBe("failed");

    expect(await provisioner.remove("embed")).toBe(true);
    expect(await store.diskBytes("embed")).toBe(0);
    expect(provisioner.status().state).toBe("idle");
    await new Promise((r) => setTimeout(r, 30));
    expect(await store.diskBytes("embed")).toBe(0);
    provisioner.retry();
    expect(await settled()).toBe("ready");
    expect(await store.diskBytes("embed")).toBe(50_000);
  });
});
