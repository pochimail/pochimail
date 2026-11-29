// Guards: a switch that drops the working model before the new one is verified, a delete that leaves the model in use, a bigger model than the tier's, and a bad hash shown as fine.
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { manifestSchema } from "@pochimail/ai/manifest";
import { createModelStore } from "@pochimail/ai/model-store";
import { egressPolicy } from "@pochimail/net/egress/allowlist";
import { createModelDownloader } from "@pochimail/net/egress/model-download";
import { createFakeModelServer } from "@pochimail/testing/fake-model-server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProvisioner } from "./provisioner.ts";

const commit = "d".repeat(40);
const payload = (seed: number) =>
  Uint8Array.from({ length: 50_000 }, (_u, at) => (at * 7 + seed) % 251);
const bytes = { embed: payload(1), small: payload(2), big: payload(3) };
const urlPath = (name: string) => `/owner/repo/resolve/${commit}/${name}.bin`;
const model = (id: string, role: string, tiers: string[], name: keyof typeof bytes) => ({
  id,
  role,
  tiers,
  name: id,
  publisher: "Test",
  minRamGiB: 1,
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
  models: [
    model("embed", "embedding", ["T0", "T1", "T2"], "embed"),
    model("small", "generative", ["T1"], "small"),
    model("big", "generative", ["T2"], "big"),
  ],
});

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

const setup = async (served: Partial<Record<keyof typeof bytes, Uint8Array>> = bytes) => {
  const dir = await mkdtemp(join(tmpdir(), "pochimail-switch-"));
  dirs.push(dir);
  const server = createFakeModelServer({
    files: Object.fromEntries(Object.entries(served).map(([name, data]) => [urlPath(name), data])),
  });
  const store = createModelStore({
    dir,
    manifest,
    transport: createModelDownloader({
      allowlist: egressPolicy.createForModelDownloads(),
      fetch: server.fetch,
    }),
  });
  const swaps: string[] = [];
  const provisioner = createProvisioner({
    store,
    manifest,
    detectTier: async () => "T2",
    onSwapped: () => swaps.push("swapped"),
  });
  provisioner.start();
  await vi.waitFor(() => expect(provisioner.status().state).toBe("ready"));
  return { dir, provisioner, swaps, store };
};
const ready = (p: { status(): { state: string } }) =>
  vi.waitFor(() => expect(p.status().state).toBe("ready"));

describe("the models in use, and switching within the tier", () => {
  it("lists the tier's models, the recommended one in use, with sizes measured on disk", async () => {
    const { provisioner } = await setup();
    const listing = await provisioner.listing();
    expect(listing.map((m) => [m.id, m.inUse, m.recommended, m.state])).toEqual([
      ["embed", true, true, "ready"],
      ["small", false, false, "not-downloaded"],
      ["big", true, true, "ready"],
    ]);
    expect(listing.find((m) => m.id === "big")?.diskBytes).toBe(50_000);
  });

  it("switches to a lower model, keeps the old one on disk, and refuses an id the tier may not run", async () => {
    const { provisioner, swaps } = await setup();
    const before = provisioner.paths().llm;
    expect(provisioner.select("nope")).toBe(false);
    expect(provisioner.select("small")).toBe(true);
    // The old model is still the one loaded until the new one is verified.
    expect(provisioner.paths().llm).toBe(before);
    await vi.waitFor(() => expect(provisioner.paths().llm).toContain("small"));
    await ready(provisioner);
    expect(swaps).toHaveLength(2);
    const listing = await provisioner.listing();
    expect(listing.find((m) => m.id === "small")?.inUse).toBe(true);
    expect(listing.find((m) => m.id === "big")).toMatchObject({ inUse: false, state: "ready" });
    expect(provisioner.select(null)).toBe(true);
    await vi.waitFor(() => expect(provisioner.paths().llm).toContain("big"));
  });

  it("keeps the old model and the old choice when the new one fails its hash", async () => {
    const { provisioner } = await setup({ ...bytes, small: payload(9) });
    const before = provisioner.paths().llm;
    provisioner.select("small");
    await vi.waitFor(() => expect(provisioner.status().state).toBe("failed"));
    expect(provisioner.status().failure).toBe("hash-mismatch");
    expect(provisioner.paths().llm).toBe(before);
    expect((await provisioner.listing()).find((m) => m.id === "big")?.inUse).toBe(true);
  });

  it("verify reports a changed file as failed and stops using it; delete frees the bytes and does not download again", async () => {
    const { dir, provisioner, store } = await setup();
    const file = join(dir, "big", "big.bin");
    const content = await readFile(file);
    content[0] = (content[0] ?? 0) ^ 1;
    await writeFile(file, content);
    provisioner.verify();
    await vi.waitFor(() => expect(provisioner.status().state).toBe("failed"));
    expect(provisioner.status().failure).toBe("hash-mismatch");
    expect(provisioner.paths().llm).toBeUndefined();
    expect((await provisioner.listing()).find((m) => m.id === "big")?.state).toBe("failed");

    await provisioner.remove("big");
    expect(await store.diskBytes("big")).toBe(0);
    expect(provisioner.status().state).toBe("idle");
    await new Promise((r) => setTimeout(r, 30));
    expect(await store.diskBytes("big")).toBe(0);
    provisioner.retry();
    await ready(provisioner);
    expect(await store.diskBytes("big")).toBe(50_000);
  });
});
