import type { Account } from "@pochimail/accounts/model/account";
import type { SignalKind } from "@pochimail/classification/model/signal";
import { explain } from "@pochimail/classification/use-cases/explain";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { Clock } from "@pochimail/kernel/clock";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import {
  AccountId,
  type AccountId as AccountIdType,
  type MessageId,
  type WorkspaceId,
} from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { REVIEW_PAGE_SIZE } from "../shared/ipc/review-contract.ts";
import type { Handlers } from "../shared/ipc/server.ts";
import { PROTECTED_CATEGORIES } from "./apply-procedure.ts";

/** What a list needs to show a row: subject and snippet by id, live (the mailbox's display-fields port, structurally). */
export interface DisplayReader {
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly { id: string; subject: string; snippet: string }[], DomainError>;
}

export interface ReviewProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly clock: Clock;
  readonly uow: WorkflowUnitOfWork;
  /** Reads subjects and snippets from the provider; without it the lists show counts only. */
  readonly displayFor?: (account: Account) => DisplayReader;
}

const unwrapOrThrow = <T>(result: { ok: true; value: T } | { ok: false; error: Error }): T => {
  if (!result.ok) throw result.error;
  return result.value;
};

/** A cursor names the account being walked and that account's own position in it. */
const splitCursor = (cursor: string | undefined): { index: number; inner: string | undefined } => {
  if (cursor === undefined) return { index: 0, inner: undefined };
  const bar = cursor.indexOf("|");
  const index = Number.parseInt(bar === -1 ? cursor : cursor.slice(0, bar), 10);
  return {
    index: Number.isInteger(index) && index >= 0 ? index : 0,
    inner: bar === -1 ? undefined : cursor.slice(bar + 1),
  };
};

/** The signals of `ids`, by message. */
async function signalsOf(
  deps: ReviewProcedureDeps,
  accountId: AccountIdType,
  ids: readonly MessageId[],
): Promise<ReadonlyMap<string, readonly SignalKind[]>> {
  const signals = unwrapOrThrow(
    await deps.uow.reads.mailboxFacts.signals(deps.workspaceId, accountId, ids, deps.clock.now()),
  );
  const byMessage = new Map<string, SignalKind[]>();
  for (const s of signals)
    byMessage.set(s.messageId, [...(byMessage.get(s.messageId) ?? []), s.kind as SignalKind]);
  return byMessage;
}

/** Whether a message carries a protecting signal (ADR 0012). */
const isGuarded = (signals: readonly SignalKind[] | undefined): boolean =>
  (signals ?? []).some((kind) => PROTECTING_SIGNALS.includes(kind));

/** The sender hashes among `hashes` that the person marked Keep (ADR 0013). */
async function keptHashes(
  deps: ReviewProcedureDeps,
  accountId: AccountIdType,
  hashes: readonly string[],
): Promise<ReadonlySet<string>> {
  const kept = new Set<string>();
  for (const hash of new Set(hashes)) {
    if (hash === "") continue;
    const rules = unwrapOrThrow(
      await deps.uow.reads.keepRules.list(deps.workspaceId, accountId, hash),
    );
    if (rules.length > 0) kept.add(hash);
  }
  return kept;
}

/** The next page is this account's next one, else the next account's first, else none. */
const nextCursorOf = (inner: string | null, index: number, accounts: number): string | null => {
  if (inner !== null) return `${index}|${inner}`;
  return index + 1 < accounts ? String(index + 1) : null;
};

/**
 * `review.list` (#133): the stored emails of one type, as many as the sidebar counts, with their subjects read live from
 * the provider (ADR 0014). Whether an email is protected is decided here from stored signals, never by the screen.
 */
export function createReviewProcedures(
  deps: ReviewProcedureDeps,
): Pick<Handlers["procedures"], "review.list"> {
  const { uow, workspaceId } = deps;
  return {
    "review.list": async ({ accountIds, type, cursor }) => {
      const ids: AccountIdType[] = accountIds.flatMap((id) => {
        const parsed = AccountId(id);
        return parsed.ok ? [parsed.value] : [];
      });
      // The sidebar counts only mail with a decision; a stored label alone is a default, not a type.
      const counted = unwrapOrThrow(await uow.reads.messages.countByType(workspaceId, ids));
      const total = counted.classified[type] ?? 0;
      const { index, inner } = splitCursor(cursor);
      const accountId = ids[index];
      if (accountId === undefined) return { status: "ok", total, items: [], nextCursor: null };

      const stored = unwrapOrThrow(
        await uow.reads.messages.query(workspaceId, {
          accountId,
          category: type,
          limit: REVIEW_PAGE_SIZE,
          ...(inner === undefined ? {} : { cursor: inner }),
        }),
      );
      const decisions = new Map(
        unwrapOrThrow(
          await uow.reads.mailboxFacts.decisions(
            workspaceId,
            stored.items.map((m) => m.id),
          ),
        ).map((d) => [d.messageId, d] as const),
      );
      const page = { ...stored, items: stored.items.filter((m) => decisions.has(m.id)) };
      const nextCursor = nextCursorOf(page.nextCursor, index, ids.length);
      const account = unwrapOrThrow(await uow.reads.accounts.get(workspaceId, accountId));
      const reader = deps.displayFor?.(account);
      if (reader === undefined) return { status: "offline", total };
      const fields = await reader.fetchDisplayFields(
        page.items.map((m) => m.id),
        new AbortController().signal,
      );
      if (!fields.ok)
        return { status: fields.error.code === "provider.offline" ? "offline" : "failed", total };

      const signals = await signalsOf(
        deps,
        accountId,
        page.items.map((m) => m.id),
      );
      const keptSenders = await keptHashes(
        deps,
        accountId,
        page.items.map((m) => m.senderHash),
      );
      const shown = new Map(fields.value.map((f) => [f.id, f]));
      return {
        status: "ok",
        total,
        nextCursor,
        items: page.items.map((m) => ({
          id: m.id,
          accountId: m.accountId,
          subject: shown.get(m.id)?.subject ?? "",
          snippet: shown.get(m.id)?.snippet ?? "",
          sizeBytes: m.size ?? null,
          protectedMail: PROTECTED_CATEGORIES.includes(type) || isGuarded(signals.get(m.id)),
          suspicious: m.suspicious !== undefined,
          archived: m.archived === true,
          kept: keptSenders.has(m.senderHash),
          explanation: { reason: explain({ reason: decisions.get(m.id)?.reason ?? "" }).reason },
        })),
      };
    },
  };
}
