export const MOTION = {
  pressMs: 150,
  panelMs: 220,
  screenMs: 220,
  sheetMs: 250,
  progressMs: 600,
  countUpMs: 600,
  storageBarMs: 700,
  storageBarHatchedDelayMs: 140,
  rowFoldMs: 260,
  rowFadeMs: 200,
  toastMs: 220,
  switchMs: 180,
  undoMs: 5000,
  mascotBreathingMs: 4200,
  mascotBlinkMs: 5300,
  mascotFoundMs: 620,
  mascotIdleMs: 800,
  mascotIdleMinGapMs: 9000,
  mascotIdleMaxGapMs: 18000,
  presenceBreathMs: 5200,
  presenceSleepyBreathMs: 7500,
  presenceSwayMs: 2800,
  presenceHopMs: 1200,
  presenceLookMs: 700,
  presenceLookReturnMs: 900,
  presencePoseFadeMs: 240,
  reducedFadeMs: 200,
  scanGlideMs: 2400,
  skeletonShimmerMs: 1600,
  flapMs: 420,
  letterMs: 520,
  mailDropMs: 900,
  tickerSlotMs: 1600,
} as const;

export const MOTION_FADE_EASE = "ease-out";
export const MOTION_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
export const MOTION_SPRING = "cubic-bezier(0.34, 1.4, 0.64, 1)";
export const easeOutCubic = (k: number) => 1 - (1 - k) ** 3;

export function transition(
  ...parts: { property: string; ms: number; delayMs?: number; ease?: string }[]
): string {
  return parts
    .map((p) => `${p.property} ${p.ms}ms ${p.ease ?? MOTION_EASE} ${p.delayMs ?? 0}ms`)
    .join(", ");
}
