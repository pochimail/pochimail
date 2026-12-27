import { isAutomaticBatch } from "@pochimail/actions/policies/accepted-senders";
import type { InputOf, OutputOf } from "#shared/ipc/contract.ts";

type ListedEntry = OutputOf<"activity.list">["entries"][number];
export type Entry = Omit<ListedEntry, "senders">;
export type Show = NonNullable<InputOf<"activity.list">["show"]>;

export type ActionEntry = Omit<Entry, "unsubscribed" | "accounts" | "automatic"> & {
  readonly accountId: string | null;
  readonly cancelled: boolean;
};

const sum = (parts: readonly ActionEntry[], pick: (part: ActionEntry) => number) =>
  parts.reduce((total, part) => total + pick(part), 0);

const isUnmoved = (outcome: Entry["outcome"]) => outcome === "pending" || outcome === "cancelled";

function outcomeOf(main: readonly ActionEntry[], changed: number): Entry["outcome"] {
  const [head] = main;
  if (head !== undefined && isUnmoved(head.outcome))
    if (main.every((part) => part.outcome === head.outcome)) return head.outcome;
  if (main.every((part) => part.outcome === "undone")) return "undone";
  if (changed === 0) return main.every((part) => part.outcome === "refused") ? "refused" : "failed";
  return main.some((part) => ["partial", "failed", "refused", "cancelled"].includes(part.outcome))
    ? "partial"
    : "applied";
}

function undoOf(parts: readonly ActionEntry[], main: readonly ActionEntry[]): Entry["undo"] {
  if (parts.some((part) => part.undo === "available")) return "available";
  if (parts.some((part) => part.undo === "cancellable")) return "cancellable";
  return main.some((part) => part.undo === "irreversible") ? "irreversible" : "unavailable";
}

function mergeConfirmation(parts: readonly [ActionEntry, ...ActionEntry[]]): Entry {
  const moves = parts.filter((part) => part.kind !== "unsubscribe");
  const unsubscribes = parts.filter((part) => part.kind === "unsubscribe");
  const kind = moves.length > 0 ? moves : unsubscribes;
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
    restored: main.every((part) => part.outcome === "undone")
      ? 0
      : sum(moves, (part) => part.restored),
    automatic: isAutomaticBatch(first.batchId ?? ""),
    outcome: outcomeOf(main, changedCount),
    undoFailed: parts.some((part) => part.undoFailed),
    at: parts.reduce((newest, part) => (part.at > newest ? part.at : newest), first.at),
    undo: undoOf(parts, main),
  };
}

export function groupByConfirmation(actions: readonly ActionEntry[]): Entry[] {
  const groups = new Map<string, [ActionEntry, ...ActionEntry[]]>();
  for (const action of actions) {
    // Mail still waiting, or cancelled by the person, is listed apart from what the same confirmation
    // did move. What a stopped rule withdrew stays with its batch.
    const apart =
      action.outcome === "pending" ||
      (action.outcome === "cancelled" && !isAutomaticBatch(action.batchId ?? ""));
    const state = apart ? action.outcome : "";
    const key = `${state} ${action.batchId ?? action.actionId}`;
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [action]);
    else group.push(action);
  }
  return [...groups.values()].flatMap((parts) => {
    const entry = mergeConfirmation(parts);
    return entry.automatic && parts.every((part) => part.cancelled) ? [] : [entry];
  });
}

export const matches = (entry: Entry, show: Show): boolean =>
  entry.kind === show || (show === "unsubscribe" && entry.unsubscribed > 0);

export function countsOf(actions: readonly ActionEntry[]): Record<Show, number> {
  const of = (kind: Show) =>
    sum(
      actions.filter((action) => action.kind === kind && action.outcome !== "undone"),
      (action) => action.changedCount,
    );
  return { archive: of("archive"), trash: of("trash"), unsubscribe: of("unsubscribe") };
}
