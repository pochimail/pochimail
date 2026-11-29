import type { Account } from "@pochimail/accounts/model/account";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type { DomainError } from "@pochimail/kernel/errors";
import {
  AccountId,
  type AccountId as AccountIdType,
  type WorkspaceId,
} from "@pochimail/kernel/ids";
import type { WorkflowUnitOfWork } from "@pochimail/workflows/ports/unit-of-work";
import { REVIEW_PAGE_SIZE, SENDER_MESSAGES_MAX } from "../shared/ipc/review-contract.ts";
import type { Handlers } from "../shared/ipc/server.ts";
import { PROTECTED_CATEGORIES } from "./apply-procedure.ts";

/** What a list needs to name a row: who sent each email, by id, live (the mailbox's display-fields port, structurally). */
export interface DisplayReader {
  fetchDisplayFields(
    ids: readonly string[],
    signal: CancelSignal,
  ): AsyncResult<readonly { id: string; sender: string }[], DomainError>;
}

export interface ReviewProcedureDeps {
  readonly workspaceId: WorkspaceId;
  readonly uow: WorkflowUnitOfWork;
  /** Reads sender names from the provider; without it the lists show no names. */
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

/** Where a page of senders ended: the date and hash of its last sender, after the account's own position. */
const afterOf = (
  inner: string | undefined,
): { lastReceivedAt: string; senderHash: string } | undefined => {
  if (inner === undefined) return undefined;
  const bar = inner.indexOf("|");
  return bar === -1
    ? undefined
    : { lastReceivedAt: inner.slice(0, bar), senderHash: inner.slice(bar + 1) };
};

const accountIdsOf = (raw: readonly string[]): AccountIdType[] =>
  raw.flatMap((id) => {
    const parsed = AccountId(id);
    return parsed.ok ? [parsed.value] : [];
  });

/**
 * The review lists (#133): the stored mail of one type, one row per sender, aggregated by the store (no email is
 * ever listed, and nothing waits on the provider). Whether a sender is protected is decided here from stored
 * signals, never by the screen. Names are a separate, live read (`review.senderNames`, ADR 0014).
 */
export function createReviewProcedures(
  deps: ReviewProcedureDeps,
): Pick<Handlers["procedures"], "review.senders" | "review.senderMessages" | "review.senderNames"> {
  const { uow, workspaceId } = deps;
  return {
    "review.senders": async ({ accountIds, type, cursor }) => {
      const ids = accountIdsOf(accountIds);
      // The sidebar counts only mail with a decision; a stored label alone is a default, not a type.
      const counted = unwrapOrThrow(await uow.reads.messages.countByType(workspaceId, ids));
      const total = counted.classified[type] ?? 0;
      const { index, inner } = splitCursor(cursor);
      const accountId = ids[index];
      if (accountId === undefined) return { total, items: [], nextCursor: null };

      const after = afterOf(inner);
      const found = unwrapOrThrow(
        await uow.reads.mailboxFacts.senderGroups(workspaceId, accountId, {
          category: type,
          protectingSignals: PROTECTING_SIGNALS,
          limit: REVIEW_PAGE_SIZE + 1,
          ...(after === undefined ? {} : { after }),
        }),
      );
      const groups = found.slice(0, REVIEW_PAGE_SIZE);
      const last = groups.at(-1);
      const nextCursor = nextCursorOf(
        found.length > REVIEW_PAGE_SIZE && last !== undefined
          ? `${last.lastReceivedAt}|${last.senderHash}`
          : null,
        index,
        ids.length,
      );
      const keptSenders = await keptHashes(
        deps,
        accountId,
        groups.map((g) => g.senderHash),
      );
      return {
        total,
        nextCursor,
        items: groups.map((g) => ({
          accountId,
          senderKey: g.senderHash,
          messageId: g.latestMessageId,
          emails: g.count,
          lastAt: g.lastReceivedAt,
          sizeBytes: g.size,
          protectedMail: PROTECTED_CATEGORIES.includes(type) || g.protecting,
          suspicious: g.suspicious,
          kept: keptSenders.has(g.senderHash),
        })),
      };
    },
    "review.senderMessages": async ({ accountId, type, senderKeys }) => ({
      messageIds: [
        ...unwrapOrThrow(
          await uow.reads.mailboxFacts.messageIdsOfSenders(
            workspaceId,
            unwrapOrThrow(AccountId(accountId)),
            type,
            senderKeys,
            SENDER_MESSAGES_MAX,
          ),
        ),
      ],
    }),
    "review.senderNames": async ({ accountId, messageIds }) => {
      const account = unwrapOrThrow(
        await uow.reads.accounts.get(workspaceId, unwrapOrThrow(AccountId(accountId))),
      );
      const reader = deps.displayFor?.(account);
      if (reader === undefined) return { status: "offline" as const };
      const fields = await reader.fetchDisplayFields(messageIds, new AbortController().signal);
      if (!fields.ok)
        return { status: fields.error.code === "provider.offline" ? "offline" : "failed" } as const;
      return {
        status: "ok" as const,
        names: fields.value.map((f) => ({ messageId: f.id, name: f.sender })),
      };
    },
  };
}
