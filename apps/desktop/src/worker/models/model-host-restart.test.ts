// Guards: a model host that crashed mid-download coming back idle, so the first-launch download never resumes.
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ModelTransport } from "@pochimail/ai/downloader";
import { manifestSchema } from "@pochimail/ai/manifest";
import { createModelStore } from "@pochimail/ai/model-store";
import { createLogger } from "@pochimail/logger/logger";
import { egressPolicy } from "@pochimail/net/egress/allowlist";
import { createModelDownloader } from "@pochimail/net/egress/model-download";
import { createFakeModelServer } from "@pochimail/testing/fake-model-server";
import { createFakeTimer } from "@pochimail/testing/fake-timer";
import { describe, expect, it, vi } from "vitest";
import { superviseModelHost } from "#main/model-host-supervisor.ts";
import { createProvisioner } from "#model-host/provisioner.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { createModelSignal } from "#test-support/model-state.ts";
import { createFakeHostFactory } from "#worker/test-support/fake-model-host.ts";
import { createModelHostClient } from "./model-host-client.ts";

const commit = "a".repeat(40);
const bytes = Uint8Array.from({ length: 60_000 }, (_u, at) => (at * 11) % 251);
const path = `/owner/repo/resolve/${commit}/model.bin`;
const manifest = manifestSchema.parse({
  models: [
    {
      id: "tiny",
      role: "embedding",
      tiers: ["T0", "T1", "T2"],
      name: "Tiny",
      publisher: "Test",
      minRamGiB: 1,
      license: "MIT",
      files: [
        {
          name: "model.bin",
          url: `https://huggingface.co${path}`,
          bytes: bytes.length,
          sha256: createHash("sha256").update(bytes).digest("hex"),
        },
      ],
    },
  ],
});

describe("a model host that crashes mid-download", () => {
  it("is told to start again when it is restarted, and the download finishes", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pochimail-host-restart-"));
    const server = createFakeModelServer({ files: { [path]: bytes } });
    const real = createModelDownloader({
      allowlist: egressPolicy.createForModelDownloads(),
      fetch: server.fetch,
    });
    const hang: ModelTransport = ({ signal }) =>
      new Promise((resolve) =>
        signal?.addEventListener("abort", () => resolve({ ok: false, error: "cancelled" })),
      );
    const provisioners: ReturnType<typeof createProvisioner>[] = [];
    const signal = createModelSignal();
    const timer = createFakeTimer();
    const client = createModelHostClient({ timer });
    const factory = createFakeHostFactory(
      () => ({ classify: async () => ({ ok: true, value: [] }) }),
      (generation) => {
        const provisioner = createProvisioner({
          store: createModelStore({ dir, manifest, transport: generation === 0 ? hang : real }),
          manifest,
          detectTier: async () => "T1",
          onChange: signal.onChange,
        });
        provisioners.push(provisioner);
        return { models: provisioner };
      },
    );
    const supervisor = superviseModelHost({
      fork: factory.fork,
      worker: {
        postMessage: (_message, [port]) => {
          const ours = port as unknown as MessagePort;
          ours.start();
          client.attach(fromDomPort(ours));
        },
      },
      createChannel: () => new MessageChannel() as never,
      timer,
      logger: createLogger({ sink: { write: () => {} } }),
    });
    const restarted = vi.fn();
    client.models.onRestart(restarted);

    await client.models.start();
    await vi.waitFor(async () => expect((await client.models.status()).state).toBe("downloading"));
    factory.hosts[0]?.kill();
    timer.advance(500);

    await vi.waitFor(() => expect(factory.hosts).toHaveLength(2));
    expect(await signal.settled(() => provisioners[1]?.status())).toBe("ready");
    expect((await client.models.status()).state).toBe("ready");
    expect(restarted).toHaveBeenCalled();
    supervisor.stop();
    await rm(dir, { recursive: true, force: true });
  });
});
