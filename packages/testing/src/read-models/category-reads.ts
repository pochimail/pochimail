import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import { NotFound, type StorageError } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { byText, copy, type Data, key } from "../in-memory-store-data.ts";
import type { ReadRepositories } from "../uow-types.ts";
import { handledTest } from "./handled.ts";
import { countMessages } from "./in-memory-reads.ts";
import { isOwnCleanable } from "./sender-groups.ts";

type Guarded = <T>(
  read: () => Result<T, StorageError | NotFound>,
) => Promise<Result<T, StorageError | NotFound>>;

export const categoryReads = (
  data: () => Data,
  guarded: Guarded,
): Pick<
  ReadRepositories["messages"],
  | "countByCategory"
  | "countByTopic"
  | "countByType"
  | "listUnclassified"
  | "listSenderKeys"
  | "listTrashedIds"
  | "readContent"
> => ({
  listSenderKeys: (ws, ids) =>
    guarded(() =>
      ok(
        ids.flatMap((id) => {
          const m = data().messages.get(key(ws, id));
          return m ? [{ id, accountId: m.accountId, senderHash: m.senderHash }] : [];
        }),
      ),
    ) as never,
  listTrashedIds: (ws, accountId) =>
    guarded(() =>
      ok(
        [...data().messages.values()]
          .filter((m) => m.workspaceId === ws && m.accountId === accountId && m.trashed === true)
          .map((m) => m.id),
      ),
    ) as never,
  readContent: (ws, ids) =>
    guarded(() => {
      const held = ids.flatMap((id) => data().messages.get(key(ws, id)) ?? []);
      return held.length === ids.length ? ok(copy(held)) : err(new NotFound("Message"));
    }) as never,
  countByCategory: (ws, accountIds) =>
    guarded(() =>
      ok(countMessages(data(), ws, accountIds, (m) => [m.category], EMAIL_TYPES)),
    ) as never,
  countByType: (ws, accountIds, receivedSince = "") =>
    guarded(() => {
      const classified: Record<string, number> = {};
      let unclassified = 0;
      const handled = handledTest(data(), ws);
      for (const m of data().messages.values()) {
        if (m.workspaceId !== ws || !accountIds.includes(m.accountId)) continue;
        if (m.receivedAt < receivedSince) continue;
        if (!data().derived.has(key(ws, m.id))) unclassified += 1;
        else if (!handled(m) && !isOwnCleanable(data(), ws, m))
          classified[m.category] = (classified[m.category] ?? 0) + 1;
      }
      return ok({ classified, unclassified });
    }) as never,
  countByTopic: (ws, accountIds) =>
    guarded(() => ok(countMessages(data(), ws, accountIds, (m) => m.topicIds))) as never,
  listUnclassified: (ws, accountId, limit, retryBefore) =>
    guarded(() =>
      ok(
        [...data().messages.values()]
          .filter(
            (m) =>
              m.workspaceId === ws &&
              m.accountId === accountId &&
              !data().derived.has(key(ws, m.id)) &&
              (data().unreadable.get(key(ws, m.id)) ?? "") < retryBefore,
          )
          .map((m) => m.id)
          .sort(byText)
          .slice(0, Math.max(0, limit)),
      ),
    ) as never,
});
