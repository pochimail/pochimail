import { createHash } from "node:crypto";
import { arch, cpus, platform, totalmem } from "node:os";
import { measureCpuTokensPerSecond } from "@pochimail/ai/cpu-benchmark";
import { type GpuProbe, type ProbeFailureReason, probeGpu } from "@pochimail/ai/gpu-probe";
import {
  detectTier,
  type HardwareReport,
  hardwareReportSchema,
  type Tier,
} from "@pochimail/ai/tiers";
import type { Logger } from "@pochimail/logger/logger";
import { z } from "zod";
import { causeName } from "#shared/cause-name.ts";

const storedDetectionSchema = z.discriminatedUnion("state", [
  z.object({ state: z.literal("probing"), fingerprint: z.string() }),
  z.object({ state: z.literal("done"), fingerprint: z.string(), report: hardwareReportSchema }),
]);
type StoredDetection = z.infer<typeof storedDetectionSchema>;

interface DetectionStore {
  load(): Promise<unknown>;
  save(detection: StoredDetection): Promise<void>;
}

export interface HardwareSources {
  readonly totalMemoryBytes: () => number;
  readonly platform: () => string;
  readonly arch: () => string;
  readonly probeGpu: GpuProbe;
  readonly measureCpu: () => Promise<number>;
  readonly fingerprint: () => string;
}

interface DetectionEnv {
  readonly store: DetectionStore;
  readonly log: Logger;
}

const GIB = 1024 ** 3;

const machineFingerprint = (): string =>
  createHash("sha256")
    .update(
      [platform(), arch(), cpus()[0]?.model, cpus().length, Math.round(totalmem() / GIB)].join("|"),
    )
    .digest("hex");

const machine: HardwareSources = {
  totalMemoryBytes: totalmem,
  platform,
  arch,
  probeGpu,
  measureCpu: measureCpuTokensPerSecond,
  fingerprint: machineFingerprint,
};

const measure = async (
  log: Logger,
  sources: HardwareSources,
  crashed: boolean,
): Promise<{ report: HardwareReport; failure: ProbeFailureReason | undefined }> => {
  const probe = crashed ? ({ ok: false, error: "crash" } as const) : await sources.probeGpu();
  const facts = probe.ok ? probe.value : { gpu: "none", avx2: null };
  const report = hardwareReportSchema.parse({
    totalMemoryBytes: sources.totalMemoryBytes(),
    appleSilicon: sources.platform() === "darwin" && sources.arch() === "arm64",
    gpu: facts.gpu,
    avx2: facts.avx2,
    cpuTokensPerSecond: await sources.measureCpu().catch((cause: unknown) => {
      log.warn(`cpu speed not measured (${causeName(cause)})`);
      return null;
    }),
    gpuTokensPerSecond: null,
  });
  return { report, failure: probe.ok ? undefined : probe.error };
};

export const detectHostTier = async (
  { store, log }: DetectionEnv,
  options: { redetect?: boolean; sources?: HardwareSources } = {},
): Promise<Tier> => {
  const sources = options.sources ?? machine;
  const fingerprint = sources.fingerprint();
  const loaded = await store.load().catch((cause: unknown) => {
    if (causeName(cause) !== "ENOENT") log.warn(`stored hardware not read (${causeName(cause)})`);
    return undefined;
  });
  const stored = storedDetectionSchema.safeParse(loaded);
  const previous =
    stored.success && stored.data.fingerprint === fingerprint ? stored.data : undefined;
  if (options.redetect !== true && previous?.state === "done") return detectTier(previous.report);

  await store.save({ state: "probing", fingerprint });
  const { report, failure } = await measure(
    log,
    sources,
    options.redetect !== true && previous?.state === "probing",
  );
  await store.save({ state: "done", fingerprint, report });
  const tier = detectTier(report);
  if (failure !== undefined)
    log.warn(
      `accelerator probe failed: ${failure}; tier ${tier}; ${report.cpuTokensPerSecond ?? "unmeasured"} tokens/s`,
    );
  return tier;
};
