import type { DownloadFailure } from "@pochimail/ai/downloader";
import { type ModelManifest, modelsToUse } from "@pochimail/ai/manifest";
import type { ModelStore } from "@pochimail/ai/model-store";
import type { Tier } from "@pochimail/ai/tiers";
import { causeName } from "#shared/cause-name.ts";
import type { ModelInfo, ModelsProgress } from "#shared/models-status.ts";
import { log } from "./log.ts";

export interface ModelProvisioner {
  status(): ModelsProgress;
  listing(): Promise<readonly ModelInfo[]>;
  start(): void;
  retry(): void;
  verify(): void;
  remove(modelId: string): Promise<boolean>;
  paths(): { readonly embeddingDir: string | undefined };
}

const RATE_WINDOW_MS = 20_000;

type FailedWith = Exclude<DownloadFailure, "cancelled">;

export function createProvisioner(options: {
  readonly store: ModelStore;
  readonly manifest: ModelManifest;
  readonly detectTier: () => Promise<Tier>;
  readonly now?: () => number;
  readonly onChange?: () => void;
}): ModelProvisioner {
  const now = options.now ?? Date.now;
  let status: ModelsProgress = {
    state: "idle",
    tier: null,
    failure: null,
    receivedBytes: 0,
    totalBytes: 0,
    etaSeconds: null,
  };
  let running: Promise<void> | undefined;
  let abort: AbortController | undefined;
  const failedIds = new Set<string>();
  let embeddingDir: string | undefined;
  let samples: { at: number; bytes: number }[] = [];

  const set = (next: Partial<ModelsProgress>): void => {
    status = { ...status, ...next };
    options.onChange?.();
  };

  const etaOf = (received: number, total: number): number | null => {
    const first = samples[0];
    if (first === undefined) return null;
    const seconds = (now() - first.at) / 1000;
    const rate = seconds > 0 ? (received - first.bytes) / seconds : 0;
    return rate > 0 ? Math.ceil((total - received) / rate) : null;
  };

  const settle = async (tier: Tier): Promise<void> => {
    const resolved = await options.store.resolve(tier);
    if (resolved.status !== "ready") {
      set({ state: "failed", failure: "failed" });
      return;
    }
    const first = resolved.models[0]?.files[0];
    embeddingDir = first?.path.slice(0, first.path.length - first.name.length - 1);
    set({ state: "ready", failure: null, etaSeconds: null, receivedBytes: status.totalBytes });
  };

  const run = async (): Promise<void> => {
    const controller = new AbortController();
    abort = controller;
    try {
      const tier = await options.detectTier();
      set({ tier, state: "downloading", failure: null });
      if ((await options.store.resolve(tier)).status === "ready") return await settle(tier);
      samples = [];
      const total = modelsToUse(options.manifest, tier)
        .flatMap((m) => m.files)
        .reduce((sum, f) => sum + f.bytes, 0);
      const received = new Map<string, number>();
      const done = await options.store.download(tier, {
        signal: controller.signal,
        onProgress: (p) => {
          const at = now();
          received.set(p.modelId, p.receivedBytes);
          const sum = [...received.values()].reduce((a, b) => a + b, 0);
          samples = [...samples.filter((s) => at - s.at <= RATE_WINDOW_MS), { at, bytes: sum }];
          set({
            state: p.state,
            receivedBytes: sum,
            totalBytes: total,
            etaSeconds: etaOf(sum, total),
          });
        },
      });
      if (done.ok) return await settle(tier);
      if (controller.signal.aborted) return;
      set({
        state: "failed",
        failure: (done.error === "cancelled" ? "failed" : done.error) as FailedWith,
      });
    } catch (cause) {
      log.error(`model download failed (${causeName(cause)})`);
      set({ state: "failed", failure: "failed" });
    } finally {
      running = undefined;
    }
  };

  const begin = (): void => {
    set({ state: "downloading", failure: null });
    running = run();
  };

  const checkOnDisk = async (tier: Tier): Promise<void> => {
    failedIds.clear();
    for (const model of modelsToUse(options.manifest, tier))
      if ((await options.store.verify(model.id)) === "hash-mismatch") failedIds.add(model.id);
    if (failedIds.size === 0) return await settle(tier);
    embeddingDir = undefined;
    set({ state: "failed", failure: "hash-mismatch" });
  };

  const stateOf = (model: { id: string; sizeBytes: number }, disk: number) => {
    if (failedIds.has(model.id)) return "failed";
    if (disk >= model.sizeBytes) return "ready";
    if (status.state === "downloading" || status.state === "verifying") return status.state;
    return status.state === "failed" ? "failed" : "not-downloaded";
  };

  return {
    status: () => status,
    async listing() {
      const tier = status.tier;
      if (tier === null) return [];
      return Promise.all(
        modelsToUse(options.manifest, tier).map(async (m): Promise<ModelInfo> => {
          const sizeBytes = m.files.reduce((sum, f) => sum + f.bytes, 0);
          const diskBytes = await options.store.diskBytes(m.id);
          return {
            id: m.id,
            name: m.name,
            publisher: m.publisher,
            license: m.license,
            sizeBytes,
            diskBytes,
            state: stateOf({ id: m.id, sizeBytes }, diskBytes),
          };
        }),
      );
    },
    start: () => {
      if (running !== undefined || status.state === "ready") return;
      begin();
    },
    retry: () => {
      if (running === undefined && (status.state === "failed" || status.state === "idle")) begin();
    },
    verify: () => {
      const tier = status.tier;
      if (tier === null || running !== undefined) return;
      set({ state: "verifying", failure: null });
      running = checkOnDisk(tier).finally(() => {
        running = undefined;
      });
    },
    async remove(modelId) {
      const tier = status.tier;
      if (tier === null || !modelsToUse(options.manifest, tier).some((m) => m.id === modelId))
        return false;
      if (running !== undefined) {
        abort?.abort();
        await running;
      }
      await options.store.remove(modelId);
      failedIds.delete(modelId);
      embeddingDir = undefined;
      set({ state: "idle", failure: null, receivedBytes: 0, totalBytes: 0, etaSeconds: null });
      return true;
    },
    paths: () => ({ embeddingDir }),
  };
}
