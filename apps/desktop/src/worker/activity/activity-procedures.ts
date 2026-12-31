import type { ActionLog } from "@pochimail/actions/model/action";
import { InvalidStateError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { ACTIVITY_PAGE_SIZE, ROW_SENDERS } from "#shared/ipc/cleanup-contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { accountsOfEntries } from "#worker/common/account-of-entry.ts";
import {
  type ActionEntry,
  countsOf,
  type Entry,
  groupByConfirmation,
  matches,
} from "./activity-batches.ts";
import { createActivityDetail, senderPreview } from "./activity-detail.ts";

const KINDS: readonly Entry["kind"][] = ["archive", "unarchive", "trash", "untrash", "unsubscribe"];

const unwrapOrThrow = <T>(result: { ok: true; value: T } | { ok: false; error: Error }): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

const emailsIn = (rows: readonly ActionLog[]): number =>
  rows.reduce((sum, row) => sum + row.command.messageIds.length, 0);

interface Settled {
  readonly applied: readonly ActionLog[];
  readonly reversed: boolean;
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
  return applied.some((row) => row.irreversible) ? "irreversible" : "available";
}

/** An approved move that has not reached the provider yet. */
function waiting(rows: readonly ActionLog[]): Omit<ActionEntry, "accountId"> | undefined {
  const last = rows.at(-1);
  if (last === undefined || (last.command.kind !== "archive" && last.command.kind !== "trash"))
    return undefined;
  return {
    actionId: last.actionId,
    ...(last.batchId === undefined ? {} : { batchId: last.batchId }),
    kind: last.command.kind,
    restored: 0,
    messageCount: last.command.messageIds.length,
    changedCount: 0,
    outcome: "pending",
    undoFailed: false,
    at: last.at,
    undo: "unavailable",
    cancelled: false,
  };
}

function collapse(rows: readonly ActionLog[]): Omit<ActionEntry, "accountId"> | undefined {
  const first = rows[0];
  const last = rows.at(-1);
  const settled = rows.filter((row) => row.outcome !== "pending");
  if (first === undefined || last === undefined) return undefined;
  if (settled.length === 0) return waiting(rows);
  const applied = settled.filter((row) => row.outcome === "applied");
  const undone = settled.filter((row) => row.outcome === "undone");
  const restoredIds = new Set(undone.flatMap((row) => row.command.messageIds));
  const changed = emailsIn(applied);
  const restored = emailsIn(undone);
  const failures = settled.filter((row) => row.outcome === "failed");
  const state: Settled = {
    applied,
    reversed: applied.length > 0 && restored >= changed,
    failed: failures.some((row) => row.command.kind === first.command.kind),
  };
  const undoneSoFar = state.reversed ? 0 : restored;
  const cancelled =
    applied.length === 0 && failures.some((row) => row.errorCode === "operation.cancelled");
  return {
    actionId: first.actionId,
    ...(first.batchId === undefined ? {} : { batchId: first.batchId }),
    kind: KINDS.find((k) => k === first.command.kind) ?? "other",
    restored,
    messageCount: first.command.messageIds.length - undoneSoFar,
    changedCount: changed - undoneSoFar,
    outcome: cancelled ? "cancelled" : outcomeOf(state, rows),
    undoFailed:
      !state.reversed &&
      failures.some(
        (row) =>
          row.command.kind !== first.command.kind &&
          row.command.messageIds.some((id) => !restoredIds.has(id)),
      ),
    // An undo does not move the action to another day.
    at: applied.at(-1)?.at ?? last.at,
    undo: undoOf(state),
    cancelled,
  };
}

type Uow = WorkflowUnitOfWork;

// Appends in place: copying the list for each row grows with the square of a confirmation.
const pushTo = (lists: Map<string, ActionLog[]>, key: string, row: ActionLog): void => {
  const list = lists.get(key);
  if (list === undefined) lists.set(key, [row]);
  else list.push(row);
};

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
    for (const row of page.items) pushTo(byAction, row.actionId, row);
    next = page.nextCursor ?? undefined;
  } while (next !== undefined);
  return [...byAction.values()];
}

const newestFirst = (a: Entry, b: Entry): number => {
  if (a.at === b.at) return 0;
  return a.at < b.at ? 1 : -1;
};

/** A waiting move can be cancelled without its account; an applied one cannot be undone without it. */
async function undoState(
  uow: Uow,
  workspaceId: WorkspaceId,
  entry: Pick<ActionEntry, "outcome" | "undo">,
  first: ActionLog,
  reachable: boolean,
): Promise<Entry["undo"]> {
  const unsent =
    entry.outcome === "pending" &&
    unwrapOrThrow(await uow.reads.actionLog.isUnsent(workspaceId, first.idempotencyKey));
  if (unsent) return "cancellable";
  return reachable ? entry.undo : "unavailable";
}

async function allActions(
  uow: Uow,
  workspaceId: WorkspaceId,
  byAction: readonly ActionLog[][],
  accountIds: readonly string[] | undefined,
): Promise<ActionEntry[]> {
  const found = byAction.flatMap((rows) => {
    const entry = collapse(rows);
    const [first] = rows;
    return entry === undefined || first === undefined ? [] : [{ entry, first }];
  });
  const accounts = await accountsOfEntries(
    uow,
    workspaceId,
    found.map((each) => each.first),
  );
  const actions: ActionEntry[] = [];
  for (const [n, { entry, first }] of found.entries()) {
    const account = accounts[n];
    if (accountIds !== undefined && (account === undefined || !accountIds.includes(account.id)))
      continue;
    actions.push({
      ...entry,
      accountId: account?.id ?? null,
      undo: await undoState(uow, workspaceId, entry, first, account !== undefined),
    });
  }
  return actions;
}

const started =
  (deps: { readonly workspaceId: WorkspaceId; readonly uow: Uow }) =>
  async ({ accountIds }: { accountIds?: string[] | undefined }) => ({
    started: unwrapOrThrow(await deps.uow.reads.actionLog.hasApplied(deps.workspaceId, accountIds)),
  });

const keyOf = (row: { readonly batchId?: string | undefined; readonly actionId: string }) =>
  row.batchId ?? row.actionId;

/** Nothing moved for a waiting or cancelled entry, and what its confirmation did move has its own. */
const previewed = (entry: Entry, logs: ReadonlyMap<string, ActionLog[]>): readonly ActionLog[] =>
  entry.outcome === "pending" || entry.outcome === "cancelled"
    ? []
    : (logs.get(keyOf(entry)) ?? []);

export function createActivityProcedures(deps: {
  readonly workspaceId: WorkspaceId;
  readonly uow: Uow;
}): Handlers["procedures"] {
  const { uow, workspaceId } = deps;
  return {
    "activity.started": started(deps),
    "activity.detail": createActivityDetail(deps),
    "activity.list": async ({ accountIds, show, limit = ACTIVITY_PAGE_SIZE, cursor }) => {
      const rows = await rowsByAction(uow, workspaceId);
      const actions = await allActions(uow, workspaceId, rows, accountIds);
      const all = groupByConfirmation(actions);
      all.reverse();
      all.sort(newestFirst);
      const entries = show === undefined ? all : all.filter((entry) => matches(entry, show));
      const start = cursor === undefined ? 0 : Number.parseInt(cursor, 10);
      if (!Number.isInteger(start) || start < 0) throw new InvalidStateError("Bad cursor");
      const end = start + limit;
      const page = entries.slice(start, end);
      const logs = new Map<string, ActionLog[]>();
      for (const row of rows.flat()) pushTo(logs, keyOf(row), row);
      const listed = [];
      for (const entry of page) {
        const preview = await senderPreview(
          uow,
          workspaceId,
          previewed(entry, logs),
          accountIds,
          ROW_SENDERS,
        );
        listed.push({ ...entry, senders: preview });
      }
      return {
        entries: listed,
        nextCursor: end < entries.length ? String(end) : null,
        counts: countsOf(actions),
      };
    },
  };
}
