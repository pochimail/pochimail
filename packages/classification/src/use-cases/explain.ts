import { type ReasonCode, reasonCodeOf } from "../model/reason-code.ts";
import type { SignalKind } from "../model/signal.ts";

export interface Explanation {
  readonly reason: ReasonCode | null;
  readonly signals: readonly SignalKind[];
}

export const explain = (decision: {
  readonly reason: string;
  readonly signals?: readonly SignalKind[];
}): Explanation => ({
  reason: reasonCodeOf(decision.reason) ?? null,
  signals: [...new Set(decision.signals ?? [])].sort(),
});
