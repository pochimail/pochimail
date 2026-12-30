import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import type { EmailType } from "../model/email-type.ts";
import type { SignalKind } from "../model/signal.ts";
import type { SignalSettings } from "../model/signal-settings.ts";

const DAY_MS = 86_400_000;
export const OLD_AFTER_DAYS = 30;
export const IMPORTANT_REPLY_COUNT = 3;
export const UNSURE_CONFIDENCE = 0.5;
export const TIME_SENSITIVE_WITHIN_DAYS = 7;
export const BULK_TYPES: readonly EmailType[] = ["notification", "newsletter", "promotion"];

export interface RuleInput {
  readonly fromOwner: boolean | undefined;
  readonly receivedAt: string;
  readonly opened: boolean;
  readonly category: EmailType;
  readonly confidence: number | undefined;
  readonly now: Date;
  readonly lastInThread: boolean;
  readonly important: boolean;
  readonly flagged: boolean | undefined;
  readonly hasListUnsubscribe: boolean;
  readonly attachmentCount: number | undefined;
  readonly settings: SignalSettings;
}
interface Hit {
  readonly kind: SignalKind;
  readonly confidence: number;
  readonly reason: string;
}

type Verdict = "yes" | "no" | "unsure";

function combine(...gates: Verdict[]): Verdict {
  if (gates.includes("no")) return "no";
  return gates.includes("unsure") ? "unsure" : "yes";
}

function hit(kind: SignalKind, verdict: Verdict, confidence: number, reason: string): Hit[] {
  if (verdict === "no") return [];
  return verdict === "yes"
    ? [{ kind, confidence, reason }]
    : [{ kind, confidence: UNSURE_CONFIDENCE, reason: `Not sure, kept safe: ${reason}` }];
}

const known = (holds: boolean): Verdict => (holds ? "yes" : "no");

const decided = (i: RuleInput): boolean =>
  i.confidence !== undefined && i.confidence >= UNSURE_BELOW;

function person(i: RuleInput): Verdict {
  if (i.hasListUnsubscribe) return "no";
  if (!decided(i)) return "unsure";
  return known(i.category === "personal");
}

function typeIn(i: RuleInput, types: readonly EmailType[]): Verdict {
  return decided(i) ? known(types.includes(i.category)) : "unsure";
}

function sentByOwner(i: RuleInput): Verdict {
  return i.fromOwner === undefined ? "unsure" : known(i.fromOwner);
}

const not = (v: Verdict): Verdict => (v === "unsure" ? v : known(v === "no"));

function ageDays(i: RuleInput): number | undefined {
  const at = Date.parse(i.receivedAt);
  return Number.isNaN(at) ? undefined : (i.now.getTime() - at) / DAY_MS;
}

const between = (age: number | undefined, min: number, max: number): Verdict =>
  age === undefined ? "unsure" : known(age >= min && age <= max);

export function signalRules(i: RuleInput): Hit[] {
  const age = ageDays(i);
  const owner = sentByOwner(i);
  const last = known(i.lastInThread);
  const { recentDays, waitingAfterDays } = i.settings;
  const oldUnopenedBulk = combine(
    typeIn(i, BULK_TYPES),
    known(!i.opened),
    between(age, OLD_AFTER_DAYS, Infinity),
  );

  return [
    ...hit(
      "needs-reply",
      combine(last, not(owner), person(i), between(age, -Infinity, recentDays)),
      0.8,
      "A person wrote last and you have not answered",
    ),
    ...hit(
      "waiting-on-them",
      combine(last, owner, person(i), between(age, waitingAfterDays, recentDays)),
      0.8,
      `You wrote last, ${waitingAfterDays}+ days ago, with no answer`,
    ),
    ...hit(
      "important-sender",
      combine(known(i.important), known(owner !== "yes")),
      0.9,
      "You often reply to this sender or marked them VIP",
    ),
    ...hit(
      "provider-flagged",
      i.flagged === undefined ? "unsure" : known(i.flagged),
      1,
      "You starred or flagged it in your mail, or your provider marked it important",
    ),
    ...hit(
      "has-document",
      i.attachmentCount === undefined ? "unsure" : known(i.attachmentCount > 0),
      0.9,
      "Carries an attachment",
    ),
    ...hit(
      "time-sensitive",
      combine(
        typeIn(i, ["transactional"]),
        known(!i.opened),
        between(age, -Infinity, TIME_SENSITIVE_WITHIN_DAYS),
      ),
      0.6,
      "A recent unopened notice may have a deadline",
    ),
    ...hit(
      "old-never-opened",
      known(oldUnopenedBulk === "yes"),
      0.95,
      `Unopened for ${OLD_AFTER_DAYS}+ days`,
    ),
  ];
}
