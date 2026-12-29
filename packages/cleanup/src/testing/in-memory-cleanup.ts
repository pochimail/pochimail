import { UNSURE_BELOW } from "@pochimail/kernel/confidence";
import { Cancelled, NotFound } from "@pochimail/kernel/errors";
import type { EventEnvelope } from "@pochimail/kernel/event";
import { err, ok } from "@pochimail/kernel/result";
import { fakeSenderHash } from "@pochimail/kernel/testing/fake-sender-hash";
import type { KeepRule } from "../model/keep-rule.ts";
import type { Suggestion } from "../model/suggestion.ts";
import { ATTENTION_SIGNALS_BY_FILTER as SIGNAL } from "../policies/review-filters.ts";
import type {
  AccountFigures,
  AttentionCounts,
  DecisionFact,
  MessageFact,
} from "../ports/mailbox-facts.ts";
import type { CleanupUnitOfWork } from "../ports/unit-of-work.ts";
import { type ChoiceRows, createInMemoryServiceChoices } from "./in-memory-service-choices.ts";
import { createInMemoryServiceReads } from "./in-memory-service-reads.ts";
import { ACCOUNT_1, idOf, type Seeder, WS_A } from "./samples.ts";

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const byText = (a: string, b: string) => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

interface StoredFact extends MessageFact {
  readonly seq: number;
  readonly decision: Omit<DecisionFact, "messageId"> | null;
  readonly signals: readonly { readonly kind: string; readonly confidence: number }[];
}
function attentionOf(all: readonly StoredFact[]): AttentionCounts {
  const mail = all
    .filter((fact) => fact.decision !== null)
    .map((fact) => ({
      ...fact,
      kinds: new Set(
        fact.signals.filter((s) => s.confidence >= UNSURE_BELOW).map((s) => s.kind as string),
      ),
    }));
  const signals: Record<string, number> = {};
  for (const kind of mail.flatMap((m) => [...m.kinds])) signals[kind] = (signals[kind] ?? 0) + 1;
  const senders = (matches: (kinds: ReadonlySet<string>) => boolean) =>
    new Set(mail.filter((m) => matches(m.kinds)).map((m) => `${ACCOUNT_1}|s:${m.senderHash}`)).size;
  const reviewed = Object.values(SIGNAL);
  const asked = mail.filter((m) => m.kinds.has(SIGNAL.waiting)).map((m) => m.receivedAt);
  return {
    signals,
    waiting: senders((kinds) => kinds.has(SIGNAL.waiting) && !kinds.has(SIGNAL.important)),
    deadlines: senders((kinds) => kinds.has(SIGNAL.deadlines)),
    important: senders((kinds) => kinds.has(SIGNAL.important)),
    toReview: mail.filter((m) => reviewed.some((kind) => m.kinds.has(kind))).length,
    oldestWaitingAt: asked.sort(byText)[0] ?? null,
  };
}

interface Data {
  suggestions: Map<string, Suggestion>;
  digestState: Map<string, { at: string; sequence: number }>;
  keepRules: Map<string, KeepRule>;
  serviceChoices: ChoiceRows;
}
const empty = (): Data => ({
  suggestions: new Map(),
  digestState: new Map(),
  keepRules: new Map(),
  serviceChoices: new Map(),
});
const clone = (d: Data): Data => ({
  suggestions: new Map(d.suggestions),
  digestState: new Map(d.digestState),
  keepRules: new Map(d.keepRules),
  serviceChoices: new Map(d.serviceChoices),
});

interface InMemoryCleanup extends Seeder {
  readonly uow: CleanupUnitOfWork;
  committedEvents(): readonly EventEnvelope[];
}

export function createInMemoryCleanup(): InMemoryCleanup {
  let committed = empty();
  let events: EventEnvelope[] = [];
  const facts = new Map<string, StoredFact>();
  let counter = 0;

  const mailboxFacts: CleanupUnitOfWork["reads"]["mailboxFacts"] = {
    accountIds: async () => ok(facts.size === 0 ? [] : [ACCOUNT_1]),
    query: async (ws, q) => {
      const rows = [...facts.entries()]
        .filter(([key]) => key.startsWith(`${ws}/`))
        .map(([, f]) => f)
        .filter(
          (f) =>
            (q.afterSequence === undefined || f.seq > q.afterSequence) &&
            (q.throughSequence === undefined || f.seq <= q.throughSequence),
        )
        .sort((a, b) => byText(b.receivedAt, a.receivedAt) || byText(a.id, b.id));
      const start = q.cursor === undefined ? 0 : Number(q.cursor);
      const items = rows
        .slice(start, start + q.limit)
        .map(({ seq: _seq, decision: _d, signals: _s, ...fact }) => copy(fact));
      const end = start + items.length;
      return ok({ items, nextCursor: end < rows.length ? String(end) : null });
    },
    latestSequence: async () => ok(Math.max(0, ...[...facts.values()].map((f) => f.seq))),
    figures: async (ws, accountIds) => {
      if (facts.size === 0 || !accountIds.includes(ACCOUNT_1)) return ok([]);
      const totals = { emails: 0, savedCount: 0, savedSize: 0, totalSize: 0 };
      for (const [k, f] of facts) {
        if (!k.startsWith(`${ws}/`)) continue;
        totals.emails += 1;
        totals.savedCount += f.savedCount ?? 0;
        totals.savedSize += f.savedSize ?? 0;
        totals.totalSize += f.size ?? 0;
      }
      const row: AccountFigures = {
        accountId: ACCOUNT_1,
        mailboxSize: totals.totalSize,
        archived: 0,
        deletableSize: 0,
        unsubscribed: 0,
        ...totals,
      };
      return ok([row]);
    },
    senderGroups: async () => ok([]),
    emailsMatching: async () => ok({ emails: 0, size: 0 }),
    messageIdsOfSenders: async () => ok([]),
    messageIdsOfConfidence: async () => ok([]),
    messageIdsOfAcceptedSender: async () => ok([]),
    askableSender: async () => ok(undefined),
    senderMail: async () => ok([]),
    weeklyVolume: async (_ws, _accountId, q) => ok(Array.from({ length: q.weeks }, () => 0)),
    confidenceTotals: async () => {
      const none = { senders: 0, emails: 0, size: null, unsubscribable: 0 };
      return ok({ sure: none, call: none, kept: none, protected: none });
    },
    typeSummary: async () => ok([]),
    unindexedSenders: async () => ok([]),
    handledAmong: async () => ok([]),
    monthlyCounts: async () => ok([]),
    classifiedCounts: async () => ok([]),
    recentCounts: async () =>
      ok({ received: 0, archived: 0, autoArchived: 0, trashed: 0, unsubscribed: 0 }),
    attention: async (ws) =>
      ok(attentionOf([...facts].filter(([k]) => k.startsWith(`${ws}/`)).map(([, f]) => f))),
    decisions: async (ws, ids) =>
      ok(
        ids.flatMap((id) => {
          const f = facts.get(`${ws}/${id}`);
          return f?.decision ? [{ messageId: id, ...f.decision }] : [];
        }),
      ),
    signals: async (ws, _accountId, ids) => {
      const out = [];
      for (const id of [...ids].sort()) {
        const f = facts.get(`${ws}/${id}`);
        if (!f) return err(new NotFound("Message"));
        for (const s of [...f.signals].sort((a, b) => byText(a.kind, b.kind)))
          out.push({ messageId: id, ...s });
      }
      return ok(out);
    },
  };

  const reads = (data: () => Data): CleanupUnitOfWork["reads"] => ({
    mailboxFacts,
    services: createInMemoryServiceReads([]),
    serviceChoices: createInMemoryServiceChoices(() => data().serviceChoices),
    suggestions: {
      get: async (ws, id) => {
        const s = data().suggestions.get(`${ws}/${id}`);
        return s ? ok(copy(s)) : err(new NotFound("Suggestion"));
      },
      listPending: async (ws, page) => {
        const rows = [...data().suggestions.values()]
          .filter((s) => s.workspaceId === ws && s.state === "pending")
          .sort((a, b) => byText(a.createdAt, b.createdAt) || byText(a.id, b.id));
        const start = page.cursor === undefined ? 0 : Number(page.cursor);
        const items = rows.slice(start, start + page.limit).map(copy);
        const end = start + items.length;
        return ok({ items, nextCursor: end < rows.length ? String(end) : null });
      },
    },
    senderDomains: { of: async () => ok(new Map()), hashesOf: async () => ok([]) },
    keepRules: {
      list: async (ws, accountId, senderHash) =>
        ok(
          [...data().keepRules.values()].filter(
            (r) => r.workspaceId === ws && r.accountId === accountId && r.senderHash === senderHash,
          ),
        ),
    },
    digestState: {
      get: async (ws, accountId) => ok(data().digestState.get(`${ws}/${accountId}`)?.at ?? null),
      getSequence: async (ws, accountId) =>
        ok(data().digestState.get(`${ws}/${accountId}`)?.sequence ?? 0),
    },
  });

  const uow: CleanupUnitOfWork = {
    reads: reads(() => committed),
    run: async (work, signal) => {
      if (signal?.aborted) return err(new Cancelled());
      const draft = clone(committed);
      const pending: EventEnvelope[] = [];
      const r = reads(() => draft);
      const result = await work({
        repositories: {
          suggestions: {
            ...r.suggestions,
            save: async (s) => {
              draft.suggestions.set(`${s.workspaceId}/${s.id}`, copy(s));
              return ok(undefined);
            },
          },
          senderDomains: { ...r.senderDomains, record: async () => ok(undefined) },
          serviceChoices: createInMemoryServiceChoices(() => draft.serviceChoices),
          keepRules: {
            ...r.keepRules,
            remove: async (ws, accountId, senderHash) => {
              for (const [id, rule] of draft.keepRules)
                if (
                  rule.workspaceId === ws &&
                  rule.accountId === accountId &&
                  rule.senderHash === senderHash
                )
                  draft.keepRules.delete(id);
              return ok(undefined);
            },
            save: async (rule) => {
              draft.keepRules.set(
                `${rule.workspaceId}/${rule.accountId}/${rule.senderHash}/${rule.ruleType}`,
                copy(rule),
              );
              return ok(undefined);
            },
          },
          digestState: {
            ...r.digestState,
            set: async (ws, accountId, at, sequence) => {
              draft.digestState.set(`${ws}/${accountId}`, {
                at,
                sequence: sequence ?? draft.digestState.get(`${ws}/${accountId}`)?.sequence ?? 0,
              });
              return ok(undefined);
            },
          },
        },
        events: {
          append: async (batch) => {
            pending.push(...copy(batch));
            return ok(undefined);
          },
        },
      });
      if (signal?.aborted) return err(new Cancelled());
      if (result.ok) {
        committed = draft;
        events = [...events, ...pending];
      }
      return result;
    },
  };

  return {
    uow,
    committedEvents: () => events.map(copy),
    eventTypes: async () => events.map((e) => e.type),
    seed: async (rows) => {
      for (const [key, row] of Object.entries(rows)) {
        const n = Number(key);
        const id = idOf(n);
        const existing = facts.get(`${WS_A}/${id}`);
        const { from = "sender@example.com", ...message } = row.message ?? {};
        facts.set(`${WS_A}/${id}`, {
          id,
          senderHash: fakeSenderHash(ACCOUNT_1, from),
          category: row.category ?? "notification",
          receivedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
          opened: false,
          hasListUnsubscribe: false,
          ...message,
          seq: existing?.seq ?? ++counter,
          decision: row.undecided
            ? null
            : {
                reason: row.reason ?? "Weekly newsletter, never opened",
                confidence: row.confidence ?? 0.9,
              },
          signals: [
            ...(row.signals ?? []).map((kind) => ({ kind, confidence: 1 })),
            ...(row.unsureSignals ?? []).map((kind) => ({ kind, confidence: UNSURE_BELOW - 0.1 })),
          ],
        });
      }
    },
  };
}
