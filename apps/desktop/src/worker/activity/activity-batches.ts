import type { OutputOf } from "#shared/ipc/contract.ts";

export type Entry = OutputOf<"activity.list">["entries"][number];

/** One logged action as Activity reads it, with the account it reached (null once removed). */
export type ActionEntry = Omit<Entry, "unsubscribed" | "accounts"> & {
  readonly accountId: string | null;
};

const sum = (parts: readonly ActionEntry[], pick: (part: ActionEntry) => number) =>
  parts.reduce((total, part) => total + pick(part), 0);

function outcomeOf(main: readonly ActionEntry[], changed: number): Entry["outcome"] {
  if (main.every((part) => part.outcome === "undone")) return "undone";
  if (changed === 0) return main.every((part) => part.outcome === "refused") ? "refused" : "failed";
  return main.some((part) => ["partial", "failed", "refused"].includes(part.outcome))
    ? "partial"
    : "applied";
}

/** Undo while any part can be undone; an unsubscribe alone says it can't be. */
function undoOf(parts: readonly ActionEntry[], main: readonly ActionEntry[]): Entry["undo"] {
  if (parts.some((part) => part.undo === "available")) return "available";
  return main.some((part) => part.undo === "irreversible") ? "irreversible" : "unavailable";
}

/**
 * One confirmation as one entry: its moves on every account summed, and the senders it left alongside them.
 * A confirmation that only unsubscribed reads as the unsubscribe itself.
 */
function mergeConfirmation(parts: readonly [ActionEntry, ...ActionEntry[]]): Entry {
  const moves = parts.filter((part) => part.kind !== "unsubscribe");
  const unsubscribes = parts.filter((part) => part.kind === "unsubscribe");
  const kind = moves.length > 0 ? moves : unsubscribes;
  // Once part of it was undone (on one account), the rest is what the row counts and Undo still reaches.
  const main = kind.some((part) => part.outcome !== "undone")
    ? kind.filter((part) => part.outcome !== "undone")
    : kind;
  const changedCount = sum(main, (part) => part.changedCount);
  const first = parts[0];
  return {
    actionId: first.actionId,
    ...(first.batchId === undefined ? {} : { batchId: first.batchId }),
    kind: main[0]?.kind ?? first.kind,
    messageCount: sum(main, (part) => part.messageCount),
    changedCount,
    unsubscribed: moves.length > 0 ? sum(unsubscribes, (part) => part.changedCount) : 0,
    accounts: new Set(
      [...main, ...(moves.length > 0 ? unsubscribes : [])].flatMap((part) =>
        part.accountId === null ? [] : [part.accountId],
      ),
    ).size,
    outcome: outcomeOf(main, changedCount),
    undoFailed: parts.some((part) => part.undoFailed),
    at: parts.reduce((newest, part) => (part.at > newest ? part.at : newest), first.at),
    undo: undoOf(parts, main),
  };
}

/** Actions in write order, grouped by their confirmation's batch; one logged without a batch stays alone. */
export function groupByConfirmation(actions: readonly ActionEntry[]): Entry[] {
  const groups = new Map<string, [ActionEntry, ...ActionEntry[]]>();
  for (const action of actions) {
    const key = action.batchId ?? action.actionId;
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [action]);
    else group.push(action);
  }
  return [...groups.values()].map(mergeConfirmation);
}

/** What each filter keeps: what can still be undone, and what did not fully go through. */
export const FILTERS = {
  undo: (entry: Entry) => entry.undo === "available",
  look: (entry: Entry) =>
    entry.outcome === "partial" || entry.outcome === "failed" || entry.undoFailed,
} as const;
