import { EMAIL_TYPES } from "@pochimail/classification/model/email-type";
import type { NotFound, StorageError } from "@pochimail/kernel/errors";
import { ok, type Result } from "@pochimail/kernel/result";
import { byText, type Data, key } from "../in-memory-store-data.ts";
import { countMessages } from "./in-memory-reads.ts";
import type { ReadRepositories } from "../uow-types.ts";

type Guarded = <T>(
  read: () => Result<T, StorageError | NotFound>,
) => Promise<Result<T, StorageError | NotFound>>;

/** The in-memory message reads that look at classification: emails per type and per topic, and mail with no decision yet. */
export const categoryReads = (
  data: () => Data,
  guarded: Guarded,
): Pick<ReadRepositories["messages"], "countByCategory" | "countByTopic" | "listUnclassified"> => ({
  countByCategory: (ws, accountIds) =>
    guarded(() =>
      ok(countMessages(data(), ws, accountIds, (m) => [m.category], EMAIL_TYPES)),
    ) as never,
  countByTopic: (ws, accountIds) =>
    guarded(() => ok(countMessages(data(), ws, accountIds, (m) => m.topicIds))) as never,
  listUnclassified: (ws, accountId, limit) =>
    guarded(() =>
      ok(
        [...data().messages.values()]
          .filter(
            (m) =>
              m.workspaceId === ws &&
              m.accountId === accountId &&
              !data().derived.has(key(ws, m.id)),
          )
          .map((m) => m.id)
          .sort(byText)
          .slice(0, Math.max(0, limit)),
      ),
    ) as never,
});
