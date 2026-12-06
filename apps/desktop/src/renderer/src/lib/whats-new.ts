import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import type { OutputOf } from "#shared/ipc/contract.ts";
import { CLEANUP_TYPES, type CleanupType } from "./cleanup-types.ts";
import type { LastChecks } from "./whats-new-store.ts";

type Arrivals = OutputOf<"mailbox.arrivals">;

/** What came in since the last check over the selected accounts and has not been looked at yet. */
export type NewSince = {
  /** The earliest instant counted from (epoch ms), over the accounts that have one. */
  readonly since: number;
  /** Per type, only the types with new mail in a section not opened yet. */
  readonly types: Readonly<Partial<Record<EmailType, number>>>;
  /** New mail with no type yet, so the total never drops it. */
  readonly unclassified: number;
  /** The types plus the unclassified mail: what the headline says. */
  readonly total: number;
};

/** The one next step: the section with the most new mail, the first in sidebar order on a tie. */
export const busiestType = (news: NewSince): CleanupType | undefined =>
  CLEANUP_TYPES.reduce<CleanupType | undefined>(
    (best, type) =>
      (news.types[type] ?? 0) > (best === undefined ? 0 : (news.types[best] ?? 0)) ? type : best,
    undefined,
  );

/** A check of the account began at `startedAt` and finished: the previous check's start becomes what new mail counts from. */
export function recordFinish(checks: LastChecks, accountId: string, startedAt: number): LastChecks {
  const previous = checks[accountId];
  if (previous?.startedAt === startedAt) return checks;
  return { ...checks, [accountId]: { since: previous?.startedAt ?? null, startedAt, opened: [] } };
}

/** One account's last scan event seen in this session, and when it arrived. */
type SeenEvent = {
  readonly event: { readonly phase: string; readonly startedAt?: number | undefined };
  readonly at: number;
};

/**
 * Records every check seen finishing in this session, except for accounts no longer `known` (a removed account keeps
 * its last event, and recording it again would bring back what was dropped). `finishedAt` is when the newest of those
 * that compare with a previous check ended; a first scan never says "new".
 */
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

/** The section was opened over these accounts: its new mail is no longer pointed out for them. */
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

/** Only the accounts that still exist: a removed account leaves nothing behind. */
export function keepAccounts(checks: LastChecks, accountIds: readonly string[]): LastChecks {
  const kept = Object.entries(checks).filter(([id]) => accountIds.includes(id));
  return kept.length === Object.keys(checks).length ? checks : Object.fromEntries(kept);
}

/** The accounts with a previous check to count from, and from when. */
export const arrivalWindows = (checks: LastChecks, accountIds: readonly string[]) =>
  accountIds.flatMap((accountId) => {
    const since = checks[accountId]?.since;
    return since === null || since === undefined ? [] : [{ accountId, since }];
  });

/**
 * What is new over the accounts: each account's arrivals minus the sections it opened. `null` when nothing is
 * left to point out; mail with no type yet only counts beside a type still new.
 */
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
