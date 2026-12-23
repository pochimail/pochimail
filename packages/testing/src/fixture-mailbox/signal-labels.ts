import type { EmailType } from "@pochimail/classification/model/email-type";
import type { SignalKind } from "@pochimail/classification/model/signal";
import type { SignalSettings } from "@pochimail/classification/model/signal-settings";
import { TIME_SENSITIVE_WITHIN_DAYS } from "@pochimail/classification/policies/signal-rules";

const DAY = 86_400_000;

export interface SignalPlan {
  readonly category: EmailType;
  readonly threadKey: number;
  readonly pos: number;
  readonly inbound: boolean;
  at: number;
  opened: boolean;
  readonly signals: Set<SignalKind>;
}

export function assignThreadSignals(
  plans: readonly SignalPlan[],
  now: number,
  settings: SignalSettings,
  noReply: ReadonlySet<number> = new Set(),
): void {
  const lastOfThread = new Map<number, SignalPlan>();
  for (const plan of plans) {
    const last = lastOfThread.get(plan.threadKey);
    if (last === undefined || plan.at > last.at || (plan.at === last.at && plan.pos > last.pos))
      lastOfThread.set(plan.threadKey, plan);
  }
  for (const plan of lastOfThread.values()) {
    if (plan.category !== "personal" || noReply.has(plan.threadKey)) continue;
    const age = (now - plan.at) / DAY;
    if (age > settings.recentDays) continue;
    if (plan.inbound) plan.signals.add("needs-reply");
    else if (age >= settings.waitingAfterDays) plan.signals.add("waiting-on-them");
  }
}

export function markRecentTransactionalRead(plans: readonly SignalPlan[], now: number): void {
  for (const plan of plans)
    if (
      plan.category === "transactional" &&
      !plan.signals.has("time-sensitive") &&
      now - plan.at <= TIME_SENSITIVE_WITHIN_DAYS * DAY
    )
      plan.opened = true;
}
