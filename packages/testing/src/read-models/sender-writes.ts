import type { AsyncResult } from "@pochimail/kernel/common";
import type { StorageError } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import type { Message } from "@pochimail/mailbox/model/message";
import { type Data, key } from "../in-memory-store-data.ts";
import type { ReadRepositories, WriteRepositories } from "../uow-types.ts";

/** The senders whose mail the owner's follows in a thread, with how many threads each. */
function replyCounts(messages: readonly Message[], ownerAddress: string): Map<string, number> {
  const owner = ownerAddress.toLowerCase();
  const answeredAt = new Map<string, string>();
  for (const m of messages)
    if (m.from.toLowerCase() === owner && m.receivedAt > (answeredAt.get(m.threadId) ?? ""))
      answeredAt.set(m.threadId, m.receivedAt);
  const threads = new Map<string, Set<string>>();
  for (const m of messages) {
    if (m.from === "" || m.from.toLowerCase() === owner) continue;
    if (m.receivedAt >= (answeredAt.get(m.threadId) ?? "")) continue;
    threads.set(m.from, (threads.get(m.from) ?? new Set()).add(m.threadId));
  }
  return new Map([...threads].map(([from, ids]) => [from, ids.size]));
}

export const senderWrites = (
  data: () => Data,
  put: <T>(map: () => Map<string, T>, k: string, value: T) => AsyncResult<void, StorageError>,
  reads: ReadRepositories["senders"],
  fail: () => StorageError | null,
): WriteRepositories["senders"] => ({
  ...reads,
  upsert: (s) => put(() => data().senders, key(s.workspaceId, s.accountId, s.address), s),
  countReplies: async (ws, accountId, ownerAddress) => {
    const failure = fail();
    if (failure) return err(failure);
    const mail = [...data().messages.values()].filter(
      (m) => m.workspaceId === ws && m.accountId === accountId,
    );
    const replied = replyCounts(mail, ownerAddress);
    let first = 0;
    for (const [k, s] of data().senders) {
      const n = replied.get(s.address) ?? 0;
      if (s.workspaceId !== ws || s.accountId !== accountId || n <= s.repliedCount) continue;
      if (s.repliedCount === 0) first += 1;
      data().senders.set(k, { ...s, repliedCount: n });
    }
    return ok(first);
  },
});
