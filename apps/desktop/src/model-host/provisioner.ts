import type { DownloadFailure } from "@pochimail/ai/downloader";
import { generativeChoices, type ModelManifest, modelsToUse } from "@pochimail/ai/manifest";
import type { ModelStore } from "@pochimail/ai/model-store";
import type { Tier } from "@pochimail/ai/tiers";
import type { ModelInfo, ModelsProgress } from "../shared/models-status.ts";

export interface ModelProvisioner {
  status(): ModelsProgress;
  /** The models the detected tier may run, with what is on disk; empty until the tier is known (#314). */
  listing(): Promise<readonly ModelInfo[]>;
  /** Detects the tier, then downloads what is missing. `choice`: the generative model the person picked, if any. Does nothing while a download runs or the models are ready. */
  start(choice?: string): void;
  /** Starts again after `failed`, or downloads what a delete removed. */
  retry(): void;
  /** Switches the generative model (`null`: the recommended one): downloads it first, keeps the old one until it is verified. False when the tier may not run it. */
  select(modelId: string | null): boolean;
  /** Re-hashes the models in use against the manifest; a mismatch is `failed`, and that model stops being used. */
  verify(): void;
  /** Deletes a model's files. A download of it is cancelled; the one in use is unloaded and nothing downloads it again by itself. True when it was in use. */
  remove(modelId: string): Promise<boolean>;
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
  /** Called when the generative model in use changed or went away: the engine drops the one it has loaded. */
  readonly onSwapped?: () => void;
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
  /** The generative model the person picked; `undefined`: the tier's recommended one. */
  let choice: string | undefined;
  /** Models whose files failed the hash check on disk. */
  const failedIds = new Set<string>();
  let loaded: { llm: string | undefined; embeddingDir: string | undefined } = {
    llm: undefined,
    embeddingDir: undefined,
  };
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
    const resolved = await options.store.resolve(tier, choice);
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
    const swapped = llm !== loaded.llm;
    loaded = { llm, embeddingDir: root("embedding") };
    if (swapped) options.onSwapped?.();
    set({ state: "ready", failure: null, etaSeconds: null, receivedBytes: status.totalBytes });
  };

  /** A switch that fails goes back to the model that was in use. */
  const revert = (revertTo: { readonly choice: string | undefined } | undefined): void => {
    if (revertTo !== undefined) choice = revertTo.choice;
  };

  const run = async (revertTo?: { readonly choice: string | undefined }): Promise<void> => {
    const controller = new AbortController();
    abort = controller;
    try {
      const tier = await options.detectTier();
      set({ tier, state: "downloading", failure: null });
      if ((await options.store.resolve(tier, choice)).status === "ready") return await settle(tier);
      samples = [];
      const total = modelsToUse(options.manifest, tier, choice)
        .flatMap((m) => m.files)
        .reduce((sum, f) => sum + f.bytes, 0);
      const received = new Map<string, number>();
      const done = await options.store.download(tier, {
        choice,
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
      // A delete cancelled it and sets the state itself.
      if (controller.signal.aborted) return;
      revert(revertTo);
      set({
        state: "failed",
        failure: (done.error === "cancelled" ? "failed" : done.error) as FailedWith,
      });
    } catch {
      revert(revertTo);
      set({ state: "failed", failure: "failed" });
    } finally {
      running = undefined;
    }
  };

  const begin = (revertTo?: { readonly choice: string | undefined }): void => {
    // At once, not after the tier is known: the worker's first look must already see a download in progress.
    set({ state: "downloading", failure: null });
    running = run(revertTo);
  };

  /** Re-hashes what the tier runs. A model that fails is not used any more. */
  const checkOnDisk = async (tier: Tier): Promise<void> => {
    failedIds.clear();
    const target = modelsToUse(options.manifest, tier, choice);
    for (const model of target)
      if ((await options.store.verify(model.id)) === "hash-mismatch") failedIds.add(model.id);
    if (failedIds.size === 0) return await settle(tier);
    const failedRole = (role: "generative" | "embedding") =>
      target.some((m) => m.role === role && failedIds.has(m.id));
    loaded = {
      llm: failedRole("generative") ? undefined : loaded.llm,
      embeddingDir: failedRole("embedding") ? undefined : loaded.embeddingDir,
    };
    if (failedRole("generative")) options.onSwapped?.();
    set({ state: "failed", failure: "hash-mismatch" });
  };

  const recommendedOf = (tier: Tier) =>
    modelsToUse(options.manifest, tier).find((m) => m.role === "generative")?.id;

  const stateOf = (model: { id: string; sizeBytes: number }, disk: number, inUse: boolean) => {
    if (failedIds.has(model.id)) return "failed";
    if (disk >= model.sizeBytes) return "ready";
    if (!inUse) return "not-downloaded";
    if (status.state === "downloading" || status.state === "verifying") return status.state;
    return status.state === "failed" ? "failed" : "not-downloaded";
  };

  return {
    status: () => status,
    async listing() {
      const tier = status.tier;
      if (tier === null) return [];
      const using = new Set(modelsToUse(options.manifest, tier, choice).map((m) => m.id));
      const recommended = new Set(modelsToUse(options.manifest, tier).map((m) => m.id));
      const offered = new Set(generativeChoices(options.manifest, tier).map((m) => m.id));
      const shown = options.manifest.models.filter(
        (m) => recommended.has(m.id) || offered.has(m.id),
      );
      return Promise.all(
        shown.map(async (m): Promise<ModelInfo> => {
          const sizeBytes = m.files.reduce((sum, f) => sum + f.bytes, 0);
          const diskBytes = await options.store.diskBytes(m.id);
          return {
            id: m.id,
            role: m.role,
            name: m.name,
            publisher: m.publisher,
            license: m.license,
            minRamGiB: m.minRamGiB,
            sizeBytes,
            diskBytes,
            inUse: using.has(m.id),
            recommended: recommended.has(m.id),
            state: stateOf({ id: m.id, sizeBytes }, diskBytes, using.has(m.id)),
          };
        }),
      );
    },
    start: (initial) => {
      if (running !== undefined || status.state === "ready") return;
      if (initial !== undefined) choice = initial;
      begin();
    },
    retry: () => {
      if (running === undefined && (status.state === "failed" || status.state === "idle")) begin();
    },
    select: (modelId) => {
      const tier = status.tier;
      if (tier === null || running !== undefined) return false;
      const next = modelId === recommendedOf(tier) ? undefined : (modelId ?? undefined);
      if (
        next !== undefined &&
        !generativeChoices(options.manifest, tier).some((m) => m.id === next)
      )
        return false;
      const previous = choice;
      choice = next;
      begin({ choice: previous });
      return true;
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
      const model = options.manifest.models.find((m) => m.id === modelId);
      if (model === undefined) return false;
      const inUse =
        tier !== null && modelsToUse(options.manifest, tier, choice).some((m) => m.id === modelId);
      if (inUse && running !== undefined) {
        abort?.abort();
        await running;
      }
      await options.store.remove(modelId);
      failedIds.delete(modelId);
      if (!inUse) {
        options.onChange?.();
        return false;
      }
      loaded =
        model.role === "generative"
          ? { ...loaded, llm: undefined }
          : { ...loaded, embeddingDir: undefined };
      set({ state: "idle", failure: null, receivedBytes: 0, totalBytes: 0, etaSeconds: null });
      if (model.role === "generative") options.onSwapped?.();
      return true;
    },
    paths: () => loaded,
  };
}
