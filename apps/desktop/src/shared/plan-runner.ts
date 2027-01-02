import type { EmailType } from "@pochimail/classification/model/email-type";
import type { RpcClient } from "#shared/ipc/client.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { Decision } from "./cleanup-moves.ts";

/** A row of Clean up's sender lists: what a move acts on. */
export type SectionRow = OutputOf<"review.senders">["items"][number];

export const rowKey = (row: Pick<SectionRow, "accountId" | "senderKey">): string =>
  `${row.accountId}|${row.senderKey}`;

export interface PlanOutcome {
  readonly moved: number;
  /** Approved, but waiting for the connection. */
  readonly waiting: number;
  readonly unsubscribed: number;
  /** The senders asked to unsubscribe who were not. */
  readonly notUnsubscribed: readonly SectionRow[];
  readonly kept: number;
  readonly left: number;
  readonly batchIds: readonly string[];
  readonly done: readonly string[];
  readonly finalUnsubscribes: number;
  readonly failed: boolean;
}

type Kind = Exclude<Decision, "keep">;
type Tally = {
  moved: number;
  waiting: number;
  unsubscribed: number;
  notUnsubscribed: SectionRow[];
  finalUnsubscribes: number;
  kept: number;
  left: number;
  batchIds: string[];
  done: string[];
  stopped: boolean;
};

/** An archive only has the mail still in the inbox to move. */
const movable = (kind: "archive" | "trash") =>
  kind === "archive" ? { inboxOnly: true as const } : {};

export function planRunner(client: RpcClient, type: EmailType, onMoved: (emails: number) => void) {
  const batchId = `batch_${crypto.randomUUID()}`;
  const tally: Tally = {
    moved: 0,
    waiting: 0,
    unsubscribed: 0,
    notUnsubscribed: [],
    finalUnsubscribes: 0,
    kept: 0,
    left: 0,
    batchIds: [],
    done: [],
    stopped: false,
  };
  const apply = async (
    accountId: string,
    kind: Kind,
    messageIds: string[],
    includeProtected = false,
  ) => {
    const answer = await client.call("cleanup.apply", {
      accountId,
      kind,
      messageIds,
      batchId,
      confirmed: true,
      ...(includeProtected ? { includeProtected: true as const } : {}),
    });
    if (kind === "unsubscribe") {
      tally.unsubscribed += answer.applied;
      if (answer.applied > 0) tally.finalUnsubscribes += 1;
    } else {
      tally.left += answer.refused + answer.failed;
      tally.moved += answer.applied;
      tally.waiting += answer.queued;
      onMoved(answer.applied + answer.queued);
      if (answer.applied > 0 && !tally.batchIds.includes(answer.batchId))
        tally.batchIds.push(answer.batchId);
    }
    return answer;
  };
  const drain = async (
    accountId: string,
    kind: "archive" | "trash",
    next: () => Promise<{ messageIds: string[]; more: boolean }>,
    includeProtected = false,
  ) => {
    for (;;) {
      const { messageIds, more } = await next();
      if (messageIds.length === 0) return;
      const answer = await apply(accountId, kind, messageIds, includeProtected);
      if (answer.queued > 0) tally.stopped = true;
      if (!more || tally.stopped || answer.applied === 0) return;
    }
  };
  const unsubscribe = async (accountId: string, rows: readonly SectionRow[]) => {
    const asked = rows.filter((row) => row.canUnsubscribe && !row.kept);
    let answered = 0;
    try {
      // One sender at a time: the answer counts senders, it does not say which.
      for (const row of asked) {
        const answer = await apply(accountId, "unsubscribe", [row.messageId]);
        if (answer.applied === 0) tally.notUnsubscribed.push(row);
        answered += 1;
      }
    } finally {
      // A call that threw leaves its sender and those after it still subscribed, as far as we know.
      tally.notUnsubscribed.push(...asked.slice(answered));
    }
  };
  const sureSenders = async (accountId: string, except: readonly string[]) => {
    const rows: SectionRow[] = [];
    let cursor: string | undefined;
    do {
      const page = await client.call("review.senders", {
        accountIds: [accountId],
        type,
        confidence: "sure",
        ...(cursor === undefined ? {} : { cursor }),
      });
      rows.push(...page.items.filter((row) => !except.includes(row.senderKey)));
      cursor = page.nextCursor ?? undefined;
    } while (cursor !== undefined);
    return rows;
  };
  return {
    tally,
    async bulk(accountId: string, decision: Decision, except: string[]) {
      if (decision === "keep") return;
      if (decision === "unsubscribe")
        await unsubscribe(accountId, await sureSenders(accountId, except));
      const kind = decision === "trash" ? "trash" : "archive";
      await drain(accountId, kind, () =>
        client.call("review.senderMessages", {
          accountId,
          type,
          confidence: "sure",
          except,
          ...movable(kind),
        }),
      );
    },
    async single(row: SectionRow, decision: Decision) {
      if (decision === "keep") {
        tally.kept += (
          await client.call("cleanup.keep", {
            accountId: row.accountId,
            messageIds: [row.messageId],
          })
        ).kept;
        tally.done.push(rowKey(row));
        return;
      }
      if (decision === "unsubscribe") await unsubscribe(row.accountId, [row]);
      const everything = row.confidence === "protected";
      const kind = decision === "trash" ? "trash" : "archive";
      await drain(
        row.accountId,
        kind,
        () =>
          client.call("review.senderMessages", {
            accountId: row.accountId,
            type,
            senderKeys: [row.senderKey],
            ...(everything ? {} : { actionableOnly: true as const }),
            ...movable(kind),
          }),
        everything,
      );
      tally.done.push(rowKey(row));
    },
  };
}
