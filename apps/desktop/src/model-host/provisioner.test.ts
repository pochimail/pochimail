// Guards: a first launch that never leaves rules-only, a failed hash shown as ready, and a download that does not recover.
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { manifestSchema } from "@pochimail/ai/manifest";
import { createModelStore } from "@pochimail/ai/model-store";
import { egressPolicy } from "@pochimail/net/egress/allowlist";
import { createModelDownloader } from "@pochimail/net/egress/model-download";
import { createFakeModelServer } from "@pochimail/testing/fake-model-server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProvisioner } from "./provisioner.ts";

const commit = "e".repeat(40);
const bytes = Uint8Array.from({ length: 120_000 }, (_unused, at) => (at * 13) % 251);
const path = `/owner/repo/resolve/${commit}/model.bin`;
const sha256 = createHash("sha256").update(bytes).digest("hex");
const manifest = (hash: string) =>
  manifestSchema.parse({
    models: [
      {
        id: "tiny",
        role: "embedding",
        tiers: ["T0", "T1", "T2"],
        name: "Test model",
        publisher: "Test",
        minRamGiB: 1,
        license: "MIT",
        files: [
          {
            name: "model.bin",
            url: `https://huggingface.co${path}`,
            bytes: bytes.length,
            sha256: hash,
          },
        ],
      },
    ],
  });

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

const setup = async (hash: string, serverFiles: Record<string, Uint8Array> = { [path]: bytes }) => {
  const files = serverFiles;
  const dir = await mkdtemp(join(tmpdir(), "pochimail-provision-"));
  dirs.push(dir);
  const server = createFakeModelServer({ files });
  const m = manifest(hash);
  const store = createModelStore({
    dir,
    manifest: m,
    transport: createModelDownloader({
      allowlist: egressPolicy.createForModelDownloads(),
      fetch: server.fetch,
    }),
  });
  const provisioner = createProvisioner({ store, manifest: m, detectTier: async () => "T1" });
  return { provisioner, server, files };
};

describe("createProvisioner", () => {
  it("downloads, verifies and becomes ready with the path of the model; status holds no names", async () => {
    const { provisioner } = await setup(sha256);
    expect(provisioner.status().state).toBe("idle");
    provisioner.start();
    await vi.waitFor(() => expect(provisioner.status().state).toBe("ready"));
    expect(provisioner.status()).toMatchObject({
      tier: "T1",
      receivedBytes: bytes.length,
      totalBytes: bytes.length,
    });
    expect(provisioner.paths().embeddingDir).toContain("tiny");
    expect(JSON.stringify(provisioner.status())).not.toMatch(/tiny|model\.bin|huggingface/);
  });

  it("a bad hash is failed, never ready, and retry after the file is fixed recovers", async () => {
    const wrong = { [path]: Uint8Array.from(bytes, (b) => b ^ 1) };
    const { provisioner, files } = await setup(sha256, wrong);
    provisioner.start();
    await vi.waitFor(() => expect(provisioner.status().state).toBe("failed"));
    expect(provisioner.status().failure).toBe("hash-mismatch");
    expect(provisioner.paths().embeddingDir).toBeUndefined();
    files[path] = bytes;
    provisioner.retry();
    await vi.waitFor(() => expect(provisioner.status().state).toBe("ready"));
  });

  it("start while ready makes no second download (a relaunch with the models present makes no network call)", async () => {
    const { provisioner, server } = await setup(sha256);
    provisioner.start();
    await vi.waitFor(() => expect(provisioner.status().state).toBe("ready"));
    const requests = server.requests().length;
    provisioner.start();
    await new Promise((r) => setTimeout(r, 20));
    expect(server.requests()).toHaveLength(requests);
  });
});
