import { EMAIL_TYPES, type EmailType } from "@pochimail/classification/model/email-type";
import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import type { ReviewFilter } from "@pochimail/cleanup/policies/review-filters";
import type { TypeSummary } from "@pochimail/cleanup/ports/mailbox-facts";
import type { ConfidenceTotals } from "@pochimail/cleanup/ports/section-reads";
import { AccountId, type AccountId as AccountIdType } from "@pochimail/kernel/ids";
import {
  REVIEW_PAGE_SIZE,
  SENDER_MESSAGES_MAX,
  SENDER_VOLUME_WEEKS,
} from "#shared/ipc/review-contract.ts";
import type { Handlers } from "#shared/ipc/server.ts";
import { PROTECTED_CATEGORIES } from "#worker/common/apply-procedure.ts";
import type { ReviewProcedureDeps } from "./review-deps.ts";
import { createReviewIndexProcedure } from "./review-index-procedure.ts";

export type { DisplayReader, ReviewProcedureDeps } from "./review-deps.ts";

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

/** What a list's header counts: the sidebar's decided mail of the type (a stored label alone is a default, not a type), or the mail a recommendation counted. */
async function totalOf(
  { uow, workspaceId }: ReviewProcedureDeps,
  ids: readonly AccountIdType[],
  type: EmailType,
  review: ReviewFilter | undefined,
): Promise<number> {
  if (review !== undefined)
    return unwrapOrThrow(
      await uow.reads.mailboxFacts.emailsMatching(workspaceId, ids, {
        category: type,
        protectingSignals: PROTECTING_SIGNALS,
        filter: review,
      }),
    ).emails;
  const counted = unwrapOrThrow(await uow.reads.messages.countByType(workspaceId, ids));
  return counted.classified[type] ?? 0;
}

/** The next page is this account's next one, else the next account's first, else none. */
const nextCursorOf = (inner: string | null, index: number, accounts: number): string | null => {
  if (inner !== null) return `${index}|${inner}`;
  return index + 1 < accounts ? String(index + 1) : null;
};

/** A page's position inside its account: a whole number, else the start. */
const offsetOf = (inner: string | undefined): number => {
  const n = Number.parseInt(inner ?? "0", 10);
  return Number.isInteger(n) && n >= 0 ? n : 0;
};

/** The accounts' summaries added up, one row per type that holds mail, in the sidebar's order. */
const totalsByType = (rows: readonly TypeSummary[]) =>
  EMAIL_TYPES.flatMap((type) => {
    const ofType = rows.filter((row) => row.category === type);
    if (ofType.length === 0) return [];
    const sum = (pick: (row: TypeSummary) => number) =>
      ofType.reduce((total, row) => total + pick(row), 0);
    return [
      {
        type,
        senders: sum((r) => r.senders),
        emails: sum((r) => r.emails),
        canUnsubscribe: sum((r) => r.canUnsubscribe),
      },
    ];
  });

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
): Pick<
  Handlers["procedures"],
  | "review.senders"
  | "review.senderMessages"
  | "review.section"
  | "review.senderVolume"
  | "review.senderNames"
  | "review.summary"
  | "review.indexSenders"
> {
  const { uow, workspaceId } = deps;
  return {
    ...createReviewIndexProcedure(deps),
    "review.senders": async ({
      accountIds,
      type,
      sort,
      limit,
      domain,
      cursor,
      review,
      confidence,
    }) => {
      const pageSize = limit ?? REVIEW_PAGE_SIZE;
      const ids = accountIdsOf(accountIds);
      // The sidebar counts only mail with a decision; a stored label alone is a default, not a type.
      const total = await totalOf(deps, ids, type, review);
      const asOf = deps.clock.now().toISOString();
      const { index, inner } = splitCursor(cursor);
      const accountId = ids[index];
      if (accountId === undefined) return { total, items: [], nextCursor: null, asOf };

      const offset = offsetOf(inner);
      const found = unwrapOrThrow(
        await uow.reads.mailboxFacts.senderGroups(workspaceId, accountId, {
          category: type,
          protectingSignals: PROTECTING_SIGNALS,
          sort: sort ?? "impact",
          limit: pageSize + 1,
          offset,
          ...(domain === undefined ? {} : { domain }),
          ...(review === undefined ? {} : { filter: review }),
          ...(confidence === undefined ? {} : { confidence }),
        }),
      );
      const groups = found.slice(0, pageSize);
      const nextCursor = nextCursorOf(
        found.length > pageSize ? String(offset + pageSize) : null,
        index,
        ids.length,
      );
      return {
        total,
        nextCursor,
        asOf,
        items: groups.map((g) => ({
          accountId,
          senderKey: g.key,
          domain: g.domain,
          senders: g.senders,
          messageId: g.latestMessageId,
          emails: g.count,
          firstAt: g.firstReceivedAt,
          lastAt: g.lastReceivedAt,
          sizeBytes: g.size,
          protectedMail: PROTECTED_CATEGORIES.includes(type),
          hasProtected: g.protecting,
          suspicious: g.suspicious,
          kept: g.kept,
          canUnsubscribe: g.canUnsubscribe,
          opened: g.opened,
          confidence: g.confidence,
          actionableEmails: g.actionable,
          actionableBytes: g.actionableSize,
        })),
      };
    },
    "review.summary": async ({ accountIds }) => {
      const rows: TypeSummary[] = [];
      for (const accountId of accountIdsOf(accountIds))
        rows.push(
          ...unwrapOrThrow(await uow.reads.mailboxFacts.typeSummary(workspaceId, accountId)),
        );
      return { types: totalsByType(rows) };
    },
    "review.section": async ({ accountIds, type }) => {
      const totals = unwrapOrThrow(
        await uow.reads.mailboxFacts.confidenceTotals(workspaceId, accountIdsOf(accountIds), {
          category: type,
          protectingSignals: PROTECTING_SIGNALS,
        }),
      );
      const wire = ({ senders, emails, size, unsubscribable }: ConfidenceTotals) => ({
        senders,
        emails,
        sizeBytes: size,
        unsubscribable,
      });
      return {
        sure: wire(totals.sure),
        call: wire(totals.call),
        kept: wire(totals.kept),
        protected: wire(totals.protected),
      };
    },
    "review.senderVolume": async ({ accountId, type, senderKey }) => ({
      weeks: [
        ...unwrapOrThrow(
          await uow.reads.mailboxFacts.weeklyVolume(
            workspaceId,
            unwrapOrThrow(AccountId(accountId)),
            {
              category: type,
              key: senderKey,
              weeks: SENDER_VOLUME_WEEKS,
              now: deps.clock.now(),
            },
          ),
        ),
      ],
    }),
    "review.senderMessages": async (input) => {
      const account = unwrapOrThrow(AccountId(input.accountId));
      const found = unwrapOrThrow(
        "confidence" in input
          ? await uow.reads.mailboxFacts.messageIdsOfConfidence(workspaceId, account, {
              category: input.type,
              protectingSignals: PROTECTING_SIGNALS,
              confidence: input.confidence,
              except: input.except,
              limit: SENDER_MESSAGES_MAX + 1,
            })
          : await uow.reads.mailboxFacts.messageIdsOfSenders(
              workspaceId,
              account,
              input.type,
              input.senderKeys,
              SENDER_MESSAGES_MAX + 1,
              {
                protectingSignals: PROTECTING_SIGNALS,
                ...(input.review === undefined ? {} : { filter: input.review }),
                ...(input.actionableOnly === undefined ? {} : { actionableOnly: true }),
              },
            ),
      );
      return {
        messageIds: found.slice(0, SENDER_MESSAGES_MAX),
        more: found.length > SENDER_MESSAGES_MAX,
      };
    },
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
