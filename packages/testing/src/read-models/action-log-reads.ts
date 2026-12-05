import { ok, type Result } from "@pochimail/kernel/result";
import type { Data } from "../in-memory-store-data.ts";
import { key } from "../in-memory-store-data.ts";
import type { ReadRepositories } from "../uow-types.ts";
import { sequenced } from "./in-memory-paging.ts";

/** The action log's counting reads over a dataset: the last sequence, and whether anything was applied (by the account of the first message of its command). */
export const actionLogReads = (
  data: () => Data,
  guarded: <T>(read: () => Result<T, never>) => Promise<unknown>,
): Pick<ReadRepositories["actionLog"], "lastSeq" | "hasApplied"> => ({
  lastSeq: (ws) => guarded(() => ok(sequenced(data().actionLog, ws).at(-1)?.seq ?? 0)) as never,
  hasApplied: (ws, accountIds) =>
    guarded(() =>
      ok(
        [...data().actionLog.values()].some(
          (l) =>
            l.workspaceId === ws &&
            l.outcome === "applied" &&
            (accountIds === undefined ||
              accountIds.includes(
                data().messages.get(key(ws, l.command.messageIds[0] ?? ""))?.accountId ?? "",
              )),
        ),
      ),
    ) as never,
});
