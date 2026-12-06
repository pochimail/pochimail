import type { ActionLog } from "@pochimail/actions/model/action";
import type { Clock } from "@pochimail/kernel/clock";
import { InvalidStateError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { ACTIVITY_PAGE_SIZE } from "#shared/ipc/cleanup-contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { accountOfEntry } from "#worker/common/account-of-entry.ts";
import { type ActionEntry, type Entry, FILTERS, groupByConfirmation } from "./activity-batches.ts";

const KINDS: readonly Entry["kind"][] = ["archive", "unarchive", "trash", "untrash", "unsubscribe"];

const unwrapOrThrow = <T>(result: { ok: true; value: T } | { ok: false; error: Error }): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

interface Settled {
  readonly applied: readonly ActionLog[];
  readonly reversed: boolean;
  /** The provider refused part or all of the action itself, not of an undo of it. */
  readonly failed: boolean;
}

function outcomeOf(
  { applied, reversed, failed }: Settled,
  rows: readonly ActionLog[],
): Entry["outcome"] {
  if (applied.length > 0) {
    if (reversed) return "undone";
    return failed ? "partial" : "applied";
  }
  return failed || !rows.some((row) => row.outcome === "refused") ? "failed" : "refused";
}

function undoOf({ applied, reversed }: Settled): Entry["undo"] {
  if (applied.length === 0 || reversed) return "unavailable";
  return applied.some((row) => row.irreversible || row.inverse === null)
    ? "irreversible"
    : "available";
}

/**
 * One action's rows (a `pending` row, then its final ones) as one entry. An action that only has its
 * `pending` row is still running or waits for crash recovery (#249): it is not an entry yet. A failed undo
 * logs its inverse command as `failed` under the same action: it says the undo failed, not the action.
 */
function collapse(rows: readonly ActionLog[]): Omit<ActionEntry, "accountId"> | undefined {
  const first = rows[0];
  const last = rows.at(-1);
  const settled = rows.filter((row) => row.outcome !== "pending");
  if (first === undefined || last === undefined || settled.length === 0) return undefined;
  const applied = settled.filter((row) => row.outcome === "applied");
  const undone = settled.filter((row) => row.outcome === "undone").length;
  const failures = settled.filter((row) => row.outcome === "failed");
  const state: Settled = {
    applied,
    reversed: applied.length > 0 && undone >= applied.length,
    failed: failures.some((row) => row.command.kind === first.command.kind),
  };
  return {
    actionId: first.actionId,
    ...(first.batchId === undefined ? {} : { batchId: first.batchId }),
    kind: KINDS.find((k) => k === first.command.kind) ?? "other",
    messageCount: first.command.messageIds.length,
    changedCount: applied.reduce((sum, row) => sum + row.command.messageIds.length, 0),
    outcome: outcomeOf(state, rows),
    undoFailed: !state.reversed && failures.some((row) => row.command.kind !== first.command.kind),
    at: last.at,
    undo: undoOf(state),
  };
}

type Uow = WorkflowUnitOfWork;

/** Every log row grouped by action, in write order. */
async function rowsByAction(uow: Uow, workspaceId: WorkspaceId): Promise<ActionLog[][]> {
  const byAction = new Map<string, ActionLog[]>();
  let next: string | undefined;
  do {
    const page = unwrapOrThrow(
      await uow.reads.actionLog.list(workspaceId, {
        limit: 500,
        ...(next === undefined ? {} : { cursor: next }),
      }),
    );
    for (const row of page.items)
      byAction.set(row.actionId, [...(byAction.get(row.actionId) ?? []), row]);
    next = page.nextCursor ?? undefined;
  } while (next !== undefined);
  return [...byAction.values()];
}

const newestFirst = (a: Entry, b: Entry): number => {
  if (a.at === b.at) return 0;
  return a.at < b.at ? 1 : -1;
};

/** Every action in write order, with its account (none once the account was removed, so with no undo). */
async function allActions(
  uow: Uow,
  workspaceId: WorkspaceId,
  accountIds: readonly string[] | undefined,
): Promise<ActionEntry[]> {
  const actions: ActionEntry[] = [];
  for (const rows of await rowsByAction(uow, workspaceId)) {
    const entry = collapse(rows);
    const first = rows[0];
    if (entry === undefined || first === undefined) continue;
    const account = await accountOfEntry(uow, workspaceId, first);
    if (accountIds !== undefined && (account === undefined || !accountIds.includes(account.id)))
      continue;
    actions.push({
      ...entry,
      accountId: account?.id ?? null,
      undo: account === undefined ? "unavailable" : entry.undo,
    });
  }
  return actions;
}

/** The local calendar day of a moment, as `YYYY-MM-DD`. */
const dayOf = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

const DAYS = 30;

/** `activity.days`: emails each action changed and kept changed, per local day, the last 30 days. */
const days =
  (deps: { readonly workspaceId: WorkspaceId; readonly uow: Uow; readonly clock: Clock }) =>
  async ({ accountIds }: { accountIds?: string[] | undefined }) => {
    const now = deps.clock.now();
    const emails = new Map<string, number>();
    for (const action of await allActions(deps.uow, deps.workspaceId, accountIds)) {
      if (action.outcome === "undone") continue;
      const day = dayOf(new Date(action.at));
      emails.set(day, (emails.get(day) ?? 0) + action.changedCount);
    }
    return {
      days: Array.from({ length: DAYS }, (_, index) => {
        const date = dayOf(
          new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1 - index)),
        );
        return { date, emails: emails.get(date) ?? 0 };
      }),
    };
  };

/** `activity.started`: one read that stops at the first applied action. */
const started =
  (deps: { readonly workspaceId: WorkspaceId; readonly uow: Uow }) =>
  async ({ accountIds }: { accountIds?: string[] | undefined }) => ({
    started: unwrapOrThrow(await deps.uow.reads.actionLog.hasApplied(deps.workspaceId, accountIds)),
  });

/** `activity.list` (#138): one entry per confirmation, newest first, filtered and paged by offset. */
export function createActivityProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: Uow;
  readonly clock: Clock;
}): Handlers["procedures"] {
  const { uow, workspaceId } = deps;
  return {
    "activity.started": started(deps),
    "activity.days": days(deps),
    "activity.list": async ({ accountIds, show, limit = ACTIVITY_PAGE_SIZE, cursor }) => {
      const all = groupByConfirmation(await allActions(uow, workspaceId, accountIds));
      all.reverse(); // newest write first among equal times
      all.sort(newestFirst);
      const entries = show === undefined ? all : all.filter(FILTERS[show]);
      const start = cursor === undefined ? 0 : Number.parseInt(cursor, 10);
      if (!Number.isInteger(start) || start < 0) throw new InvalidStateError("Bad cursor");
      const end = start + limit;
      return {
        entries: entries.slice(start, end),
        nextCursor: end < entries.length ? String(end) : null,
        counts: { undo: all.filter(FILTERS.undo).length, look: all.filter(FILTERS.look).length },
      };
    },
  };
}
