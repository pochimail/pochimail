import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import type { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import type { SenderScore } from "../model/sender-score.ts";
import { scoreSender, USELESS_MIN_SCORE } from "../policies/sender-score-rules.ts";
import type { SenderStatsSource } from "../ports/sender-stats-source.ts";

export interface RankUselessSendersDeps {
  readonly senders: SenderStatsSource;
  readonly clock: Clock;
}

/**
 * Ranks the senders worth proposing for unsubscribe, most useless first. Local counts only: no
 * content, and senders are known by hash. The user decides (ADR 0013); a Keep sender is never
 * returned. Scores are recomputed on each call, so nothing about a sender is stored.
 */
export class RankUselessSenders {
  constructor(private readonly deps: RankUselessSendersDeps) {}

  async execute(
    workspaceId: WorkspaceId,
    accountId: AccountId,
  ): AsyncResult<readonly SenderScore[], StorageError> {
    const stats = await this.deps.senders.forAccount(workspaceId, accountId);
    if (!stats.ok) return stats;
    const now = this.deps.clock.now();
    return ok(
      stats.value
        .map((s) => scoreSender(s, now))
        .filter((s) => s.score >= USELESS_MIN_SCORE)
        .sort((a, b) => b.score - a.score || (a.senderHash < b.senderHash ? -1 : 1)),
    );
  }
}
