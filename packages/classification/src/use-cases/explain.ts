import { type ReasonCode, reasonCodeOf } from "../model/reason-code.ts";
import type { SignalKind } from "../model/signal.ts";

/** What a screen needs to say why: codes only, to be turned into words in the user's language. */
export interface Explanation {
  /** `null` for a reason that is not a known code (an older decision): nothing is said rather than guessed. */
  readonly reason: ReasonCode | null;
  readonly signals: readonly SignalKind[];
}

/** Pure: a stored reason and the signals of a message become an explanation. It never carries a name, address or subject. */
export const explain = (decision: {
  readonly reason: string;
  readonly signals?: readonly SignalKind[];
}): Explanation => ({
  reason: reasonCodeOf(decision.reason) ?? null,
  signals: [...new Set(decision.signals ?? [])].sort(),
});
