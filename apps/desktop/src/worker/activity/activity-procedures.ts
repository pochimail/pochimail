import type { ActionLog } from "@pochimail/actions/model/action";
import { InvalidStateError } from "@pochimail/kernel/errors";
import type { WorkspaceId } from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { ACTIVITY_PAGE_SIZE, ROW_SENDERS } from "#shared/ipc/cleanup-contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { accountOfEntry } from "#worker/common/account-of-entry.ts";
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
  return applied.some((row) => row.irreversible || row.inverse === null)
    ? "irreversible"
    : "available";
}

function collapse(rows: readonly ActionLog[]): Omit<ActionEntry, "accountId"> | undefined {
  const first = rows[0];
  const last = rows.at(-1);
  const settled = rows.filter((row) => row.outcome !== "pending");
  if (first === undefined || last === undefined || settled.length === 0) return undefined;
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
  return {
    actionId: first.actionId,
    ...(first.batchId === undefined ? {} : { batchId: first.batchId }),
    kind: KINDS.find((k) => k === first.command.kind) ?? "other",
    restored,
    messageCount: first.command.messageIds.length - undoneSoFar,
    changedCount: changed - undoneSoFar,
    outcome: outcomeOf(state, rows),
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
    cancelled:
      applied.length === 0 && failures.some((row) => row.errorCode === "operation.cancelled"),
  };
}

type Uow = WorkflowUnitOfWork;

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

async function allActions(
  uow: Uow,
  workspaceId: WorkspaceId,
  byAction: readonly ActionLog[][],
  accountIds: readonly string[] | undefined,
): Promise<ActionEntry[]> {
  const actions: ActionEntry[] = [];
  for (const rows of byAction) {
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

const started =
  (deps: { readonly workspaceId: WorkspaceId; readonly uow: Uow }) =>
  async ({ accountIds }: { accountIds?: string[] | undefined }) => ({
    started: unwrapOrThrow(await deps.uow.reads.actionLog.hasApplied(deps.workspaceId, accountIds)),
  });

const keyOf = (row: { readonly batchId?: string | undefined; readonly actionId: string }) =>
  row.batchId ?? row.actionId;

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
      for (const row of rows.flat()) logs.set(keyOf(row), [...(logs.get(keyOf(row)) ?? []), row]);
      const listed = [];
      for (const entry of page) {
        const preview = await senderPreview(
          uow,
          workspaceId,
          logs.get(keyOf(entry)) ?? [],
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
