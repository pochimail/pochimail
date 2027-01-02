import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { CLEANUP_TYPES, type CleanupType } from "#shared/cleanup-moves.ts";
import type { OutputOf } from "#shared/ipc/contract.ts";
import type { LastChecks } from "./whats-new-store.ts";

type Arrivals = OutputOf<"mailbox.arrivals">;

export type NewSince = {
  readonly since: number;
  readonly types: Readonly<Partial<Record<EmailType, number>>>;
  readonly unclassified: number;
  readonly total: number;
};

export const busiestType = (news: NewSince): CleanupType | undefined =>
  CLEANUP_TYPES.reduce<CleanupType | undefined>(
    (best, type) =>
      (news.types[type] ?? 0) > (best === undefined ? 0 : (news.types[best] ?? 0)) ? type : best,
    undefined,
  );

export function recordFinish(checks: LastChecks, accountId: string, startedAt: number): LastChecks {
  const previous = checks[accountId];
  if (previous?.startedAt === startedAt) return checks;
  return { ...checks, [accountId]: { since: previous?.startedAt ?? null, startedAt, opened: [] } };
}

type SeenEvent = {
  readonly event: { readonly phase: string; readonly startedAt?: number | undefined };
  readonly at: number;
};

export function recordFinishes(
  checks: LastChecks,
  seen: Readonly<Record<string, SeenEvent>>,
  known: readonly string[] | undefined,
): { readonly checks: LastChecks; readonly finishedAt: number | null } {
  let next = checks;
  let finishedAt: number | null = null;
  for (const [accountId, { event, at }] of Object.entries(seen)) {
    if (event.phase !== "done" || event.startedAt === undefined) continue;
    if (known !== undefined && !known.includes(accountId)) continue;
    const recorded = recordFinish(next, accountId, event.startedAt);
    if (recorded !== next && recorded[accountId]?.since != null)
      finishedAt = Math.max(finishedAt ?? 0, at);
    next = recorded;
  }
  return { checks: next, finishedAt };
}

export function markOpened(
  checks: LastChecks,
  accountIds: readonly string[],
  type: EmailType,
): LastChecks {
  const changed = accountIds.filter((id) => checks[id] && !checks[id].opened.includes(type));
  if (changed.length === 0) return checks;
  const next = { ...checks };
  for (const id of changed) {
    const check = checks[id];
    if (check) next[id] = { ...check, opened: [...check.opened, type] };
  }
  return next;
}

export function keepAccounts(checks: LastChecks, accountIds: readonly string[]): LastChecks {
  const kept = Object.entries(checks).filter(([id]) => accountIds.includes(id));
  return kept.length === Object.keys(checks).length ? checks : Object.fromEntries(kept);
}

export const arrivalWindows = (checks: LastChecks, accountIds: readonly string[]) =>
  accountIds.flatMap((accountId) => {
    const since = checks[accountId]?.since;
    return since === null || since === undefined ? [] : [{ accountId, since }];
  });

export function newSince(checks: LastChecks, arrivals: Arrivals): NewSince | null {
  const types: Partial<Record<EmailType, number>> = {};
  let unclassified = 0;
  let since = Number.POSITIVE_INFINITY;
  for (const found of arrivals) {
    const check = checks[found.accountId];
    if (check?.since === null || check?.since === undefined) continue;
    since = Math.min(since, check.since);
    unclassified += found.unclassified;
    for (const type of EMAIL_TYPES) {
      const count = found.types[type] ?? 0;
      if (count > 0 && !check.opened.includes(type)) types[type] = (types[type] ?? 0) + count;
    }
  }
  const typed = Object.values(types).reduce((sum, count) => sum + count, 0);
  if (typed === 0) return null;
  return { since, types, unclassified, total: typed + unclassified };
}
