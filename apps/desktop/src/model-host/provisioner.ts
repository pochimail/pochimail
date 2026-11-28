import type { DownloadFailure } from "@pochimail/ai/downloader";
import { type ModelManifest, modelsForTier } from "@pochimail/ai/manifest";
import type { ModelStore } from "@pochimail/ai/model-store";
import type { Tier } from "@pochimail/ai/tiers";
import type { ModelsStatus } from "../shared/models-status.ts";

export interface ModelProvisioner {
  status(): ModelsStatus;
  /** Detects the tier, then downloads what is missing. Does nothing while a download runs or the models are ready. */
  start(): void;
  /** Starts again after `failed`. */
  retry(): void;
  /** Where the loaded models are, once `ready`. */
  paths(): { readonly llm: string | undefined; readonly embeddingDir: string | undefined };
}

/** The recent rate is measured over this window of progress reports. */
const RATE_WINDOW_MS = 20_000;

type FailedWith = Exclude<DownloadFailure, "cancelled">;

/**
 * Owns the first-launch download in the model host: tier, then `ModelStore.download`, with progress turned into the
 * closed status the renderer shows. The store pauses and resumes by itself while offline, so only a bad hash, a full
 * disk, a refused host or another failure ends in `failed`.
 */
export function createProvisioner(options: {
  readonly store: ModelStore;
  readonly manifest: ModelManifest;
  readonly detectTier: () => Promise<Tier>;
  readonly now?: () => number;
  /** Called after every change of the status. */
  readonly onChange?: () => void;
}): ModelProvisioner {
  const now = options.now ?? Date.now;
  let status: ModelsStatus = {
    state: "idle",
    tier: null,
    failure: null,
    receivedBytes: 0,
    totalBytes: 0,
    etaSeconds: null,
  };
  let running = false;
  let loaded: { llm: string | undefined; embeddingDir: string | undefined } = {
    llm: undefined,
    embeddingDir: undefined,
  };
  let samples: { at: number; bytes: number }[] = [];

  const set = (next: Partial<ModelsStatus>): void => {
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
    const root = (role: "generative" | "embedding") => {
      const model = resolved.models.find((m) => m.role === role);
      const first = model?.files[0];
      // A model's folder is its first file's path without the file's own relative name.
      return first === undefined
        ? undefined
        : first.path.slice(0, first.path.length - first.name.length - 1);
    };
    const llm = resolved.models.find((m) => m.role === "generative")?.files[0]?.path;
    loaded = { llm, embeddingDir: root("embedding") };
    set({ state: "ready", failure: null, etaSeconds: null, receivedBytes: status.totalBytes });
  };

  const run = async (): Promise<void> => {
    running = true;
    try {
      const tier = await options.detectTier();
      set({ tier, state: "downloading", failure: null });
      if ((await options.store.resolve(tier)).status === "ready") return await settle(tier);
      samples = [];
      const total = modelsForTier(options.manifest, tier)
        .flatMap((m) => m.files)
        .reduce((sum, f) => sum + f.bytes, 0);
      const received = new Map<string, number>();
      const done = await options.store.download(tier, {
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
      set({
        state: "failed",
        failure: (done.error === "cancelled" ? "failed" : done.error) as FailedWith,
      });
    } catch {
      set({ state: "failed", failure: "failed" });
    } finally {
      running = false;
    }
  };

  const start = (): void => {
    if (running || status.state === "ready") return;
    // At once, not after the tier is known: the worker's first look must already see a download in progress.
    set({ state: "downloading", failure: null });
    void run();
  };
  return {
    status: () => status,
    start,
    retry: () => {
      if (status.state === "failed") start();
    },
    paths: () => loaded,
  };
}
