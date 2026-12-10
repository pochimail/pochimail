import type { SenderScore, SenderStats } from "../model/sender-score.ts";

export const MIN_SENDER_MESSAGES = 3;
export const USELESS_MIN_SCORE = 0.6;

const DAY_MS = 86_400_000;
const VOLUME_FULL_AT = 20;
const AGE_FULL_AT_DAYS = 180;
const CORRECTION_PENALTY = 0.25;
const WEIGHTS = { unread: 0.6, volume: 0.25, age: 0.15 } as const;

export function scoreSender(stats: SenderStats, now: Date): SenderScore {
  const none = { senderHash: stats.senderHash, score: 0, reasons: [] };
  if (stats.kept || stats.messages < MIN_SENDER_MESSAGES) return none;
  const unread = 1 - Math.min(stats.opened, stats.messages) / stats.messages;
  const volume = Math.min(1, stats.messages / VOLUME_FULL_AT);
  const ageDays = Math.max(0, now.getTime() - Date.parse(stats.firstSeenAt)) / DAY_MS;
  const age = Math.min(1, ageDays / AGE_FULL_AT_DAYS);
  const raw =
    WEIGHTS.unread * unread +
    WEIGHTS.volume * volume +
    WEIGHTS.age * age -
    CORRECTION_PENALTY * stats.corrections;
  const reasons = [
    `${stats.messages - stats.opened} of ${stats.messages} emails never opened`,
    ...(stats.corrections > 0 ? [`you kept its mail ${stats.corrections} time(s)`] : []),
  ];
  return {
    senderHash: stats.senderHash,
    score: Math.round(Math.max(0, Math.min(1, raw)) * 1000) / 1000,
    reasons,
  };
}
