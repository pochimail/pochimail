import { z } from "zod";

export const tierSchema = z.enum(["T0", "T1", "T2"]);
export type Tier = z.infer<typeof tierSchema>;

export const gpuKindSchema = z.enum(["metal", "cuda", "vulkan", "none"]);
export type GpuKind = z.infer<typeof gpuKindSchema>;

export const hardwareReportSchema = z.object({
  totalMemoryBytes: z.number().int().nonnegative(),
  appleSilicon: z.boolean(),
  gpu: gpuKindSchema,
  avx2: z.boolean().nullable(),
  cpuTokensPerSecond: z.number().nonnegative().nullable(),
  gpuTokensPerSecond: z.number().nonnegative().nullable(),
});
export type HardwareReport = z.infer<typeof hardwareReportSchema>;

const GIB = 1024 ** 3;
const T2_MIN_MEMORY_BYTES = 16 * GIB;
const T1_MIN_MEMORY_BYTES = 8 * GIB;
const CPU_ONLY_MIN_MEMORY_BYTES = 15 * GIB;
const CPU_T1_MIN_TOKENS_PER_SECOND = 8;
const CPU_T2_MIN_TOKENS_PER_SECOND = 30;
const ACCELERATOR_MIN_SPEEDUP = 1.5;

const accelerated = (report: HardwareReport): boolean =>
  report.appleSilicon ||
  (report.gpu !== "none" &&
    report.gpuTokensPerSecond !== null &&
    report.gpuTokensPerSecond >= (report.cpuTokensPerSecond ?? 0) * ACCELERATOR_MIN_SPEEDUP);

const cpuOnlyTier = (report: HardwareReport): Tier => {
  const speed = report.cpuTokensPerSecond;
  if (report.totalMemoryBytes < CPU_ONLY_MIN_MEMORY_BYTES || report.avx2 === false) return "T0";
  if (speed === null || speed < CPU_T1_MIN_TOKENS_PER_SECOND) return "T0";
  return speed >= CPU_T2_MIN_TOKENS_PER_SECOND ? "T2" : "T1";
};

export const detectTier = (report: HardwareReport): Tier => {
  if (report.totalMemoryBytes < T1_MIN_MEMORY_BYTES) return "T0";
  if (!accelerated(report)) return cpuOnlyTier(report);
  return report.totalMemoryBytes >= T2_MIN_MEMORY_BYTES ? "T2" : "T1";
};
