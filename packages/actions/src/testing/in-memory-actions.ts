import { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { EventEnvelope } from "@pochimail/kernel/event";
import { err, ok } from "@pochimail/kernel/result";
import { type ActionLog, actionLogSchema, unresolvedPending } from "../model/action.ts";
import type { ActionsUnitOfWork } from "../ports/unit-of-work.ts";

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

interface InMemoryActions {
  readonly uow: ActionsUnitOfWork;
  committedEvents(): readonly EventEnvelope[];
}

export function createInMemoryActions(): InMemoryActions {
  let logs: ActionLog[] = [];
  let unsent = new Set<string>();
  let events: EventEnvelope[] = [];
  const unsentKey = (ws: string, key: string) => `${ws}/${key}`;
  const reads: ActionsUnitOfWork["reads"]["actionLog"] = {
    isUnsent: async (ws, key) => ok(unsent.has(unsentKey(ws, key))),
    get: async (ws, id) => {
      const found = logs.find((e) => e.workspaceId === ws && e.id === id);
      return found ? ok(copy(found)) : err(new NotFound("Action log entry"));
    },
    listForAction: async (ws, id) =>
      ok(logs.filter((e) => e.workspaceId === ws && e.actionId === id).map(copy)),
    listForKey: async (ws, key) =>
      ok(logs.filter((e) => e.workspaceId === ws && e.idempotencyKey === key).map(copy)),
    listForBatch: async (ws, id) =>
      ok(logs.filter((e) => e.workspaceId === ws && e.batchId === id).map(copy)),
    hasApplied: async (ws) => ok(logs.some((e) => e.workspaceId === ws && e.outcome === "applied")),
    lastSeq: async (ws) => ok(logs.findLastIndex((e) => e.workspaceId === ws) + 1),
    listPending: async (ws, bootSeq) =>
      ok(
        unresolvedPending(
          logs.map((entry, i) => ({ seq: i + 1, entry })).filter((r) => r.entry.workspaceId === ws),
          bootSeq,
        ).map(copy),
      ),
    list: async (ws) =>
      ok({ items: logs.filter((e) => e.workspaceId === ws).map(copy), nextCursor: null }),
  };
  return {
    committedEvents: () => events.map(copy),
    uow: {
      reads: { actionLog: reads },
      async run(work) {
        const draft = { logs: [...logs], events: [...events], unsent: new Set(unsent) };
        const result = await work({
          repositories: {
            actionLog: {
              ...reads,
              isUnsent: async (ws, key) => ok(draft.unsent.has(unsentKey(ws, key))),
              setUnsent: async (ws, key, value) => {
                if (value) draft.unsent.add(unsentKey(ws, key));
                else draft.unsent.delete(unsentKey(ws, key));
                return ok(undefined);
              },
              append: async (entry) => {
                if (!actionLogSchema.safeParse(entry).success)
                  return err(new StorageError("Invalid action log entry"));
                if (
                  draft.logs.some((e) => e.workspaceId === entry.workspaceId && e.id === entry.id)
                )
                  return err(new StorageError("Action log entry already exists"));
                draft.logs.push(copy(entry));
                return ok(undefined);
              },
            },
          },
          events: {
            append: async (batch) => {
              draft.events.push(...copy(batch));
              return ok(undefined);
            },
          },
        });
        if (result.ok) ({ logs, events, unsent } = draft);
        return result;
      },
    },
  };
}
