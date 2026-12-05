// Guards: a protected sender proposed for cleanup, an Overview figure that drifts, and a lost or phantom event.
import { ok, unwrap } from "@pochimail/kernel/result";
import { fakeSenderHash } from "@pochimail/kernel/testing/fake-sender-hash";
import { describe, expect, it } from "vitest";
import { createSuggestion } from "./model/suggestion.ts";
import { digestContract } from "./testing/digest-contract.ts";
import { digestStateContract } from "./testing/digest-state-contract.ts";
import { createInMemoryCleanup } from "./testing/in-memory-cleanup.ts";
import { ACCOUNT_1, live, makeSuggestion, WS_A } from "./testing/samples.ts";
import { suggestionRepositoryContract } from "./testing/suggestion-repository-contract.ts";
import { suggestionsContract } from "./testing/suggestions-contract.ts";
import { GetOverview } from "./use-cases/get-overview.ts";
import { KeepSender } from "./use-cases/keep-sender.ts";
import { ProposeSuggestions } from "./use-cases/propose-suggestions.ts";

const fakeClock = () => {
  let at = Date.parse("2026-01-01T00:00:00.000Z");
  return {
    now: () => new Date(at),
    advance: (ms: number) => {
      at += ms;
    },
  };
};

digestStateContract(() => createInMemoryCleanup());
suggestionRepositoryContract(() => createInMemoryCleanup());
suggestionsContract(() => ({ ...createInMemoryCleanup(), clock: fakeClock() }));
digestContract(() => ({ ...createInMemoryCleanup(), clock: fakeClock() }));

describe("Suggestion invariants", () => {
  it("rejects a suggestion without reasons (UI could not explain it)", () => {
    expect(createSuggestion({ ...makeSuggestion(), reasons: [] }).ok).toBe(false);
  });
  it.each([-0.01, 1.01, Number.NaN])(
    "rejects confidence %s outside 0..1 (autopilot threshold bypass)",
    (confidence) => {
      expect(createSuggestion({ ...makeSuggestion(), confidence }).ok).toBe(false);
    },
  );
  it("accepts a valid suggestion", () => {
    expect(createSuggestion(makeSuggestion()).ok).toBe(true);
  });
});

describe("GetOverview", () => {
  it("counts what needs the person and what could be cleaned, largest first (guards a drifting headline figure)", async () => {
    const cleanup = createInMemoryCleanup();
    await cleanup.seed({
      1: { category: "newsletter", signals: ["needs-reply"] },
      2: { category: "promotion" },
      3: { category: "promotion", signals: ["time-sensitive"] },
      4: { category: "personal" },
    });
    const overview = unwrap(
      await new GetOverview({ uow: cleanup.uow, clock: fakeClock() }).execute(WS_A, ACCOUNT_1),
    );
    expect(overview.scanned).toBe(4);
    expect([overview.waiting, overview.deadlines, overview.toReview]).toEqual([1, 1, 2]);
  });

  // Guards: an Overview cleanable figure computed by its own rule, so it differs from the list its button opens.
  it("takes each cleanable type's figure from the store's count for that type's review filter, largest first", async () => {
    const cleanup = createInMemoryCleanup();
    await cleanup.seed({ 1: { category: "promotion" } });
    const asked: string[] = [];
    const counts = { newsletter: 4, promotion: 0, notification: 9 } as Record<string, number>;
    const { mailboxFacts } = cleanup.uow.reads;
    const uow = {
      ...cleanup.uow,
      reads: {
        ...cleanup.uow.reads,
        mailboxFacts: {
          ...mailboxFacts,
          emailsMatching: async (...[, , q]: Parameters<typeof mailboxFacts.emailsMatching>) => {
            asked.push(`${q.category}:${q.filter}`);
            return ok({ emails: counts[q.category] ?? 0, size: (counts[q.category] ?? 0) * 10 });
          },
        },
      },
    };
    const overview = unwrap(await new GetOverview({ uow, clock: fakeClock() }).execute(WS_A));
    expect(asked).toEqual(["newsletter:unsubscribe", "promotion:delete", "notification:archive"]);
    expect(overview.cleanable).toEqual([
      { category: "notification", count: 9, size: 90 },
      { category: "newsletter", count: 4, size: 40 },
    ]);
  });

  // Guards: a guess inflating "to review", and one email counted twice in the headline (ADR 0012).
  it("counts only sure signals and counts an email once across waiting and important", async () => {
    const cleanup = createInMemoryCleanup();
    await cleanup.seed({
      1: { category: "personal", signals: ["needs-reply"] },
      2: { category: "personal", signals: ["needs-reply", "important-sender"] },
      3: { category: "personal", signals: ["important-sender", "time-sensitive"] },
      4: { category: "personal", unsureSignals: ["needs-reply", "time-sensitive", "has-document"] },
    });
    const overview = unwrap(
      await new GetOverview({ uow: cleanup.uow, clock: fakeClock() }).execute(WS_A, ACCOUNT_1),
    );
    expect([overview.waiting, overview.deadlines, overview.important]).toEqual([1, 1, 2]);
    expect(overview.toReview).toBe(3);
  });

  // Guards: Overview figures counting unknown sizes or attachment facts, or inventing action totals (#114).
  it("sums the stored attachment and size facts, leaving unknown rows out of the sums", async () => {
    const cleanup = createInMemoryCleanup();
    await cleanup.seed({
      1: { message: { size: 2_000_000_000, savedCount: 2, savedSize: 500_000_000 } },
      2: { message: { size: 1_000_000_000, savedCount: 1, savedSize: 700_000_000 } },
      3: {}, // stored before the provider reported sizes: unknown adds nothing
    });
    const overview = unwrap(
      await new GetOverview({ uow: cleanup.uow, clock: fakeClock() }).execute(WS_A, ACCOUNT_1),
    );
    // The fake holds no action log, so the action-derived figures are truly 0 here;
    // the repositories contract exercises them on the real stores.
    expect(overview.figures).toEqual({
      archived: 0,
      savedCount: 3,
      savedSize: 1_200_000_000,
      deletableSize: 0,
      unsubscribed: 0,
      totalSize: 3_000_000_000,
      mailboxSize: 3_000_000_000,
    });
  });
});

describe("Keep", () => {
  // Guards: a sender the person chose to Keep being proposed for cleanup again (ADR 0013).
  it("a kept sender is never proposed, and keeping twice changes nothing", async () => {
    const cleanup = createInMemoryCleanup();
    const promos = Object.fromEntries(
      [1, 2, 3].map((n) => [
        n,
        {
          category: "promotion",
          message: { from: "promo@example.com", hasListUnsubscribe: true, savedCount: 0 },
          reason: "Weekly promo, never opened",
          confidence: 0.95,
        },
      ]),
    );
    await cleanup.seed(promos);
    const clock = fakeClock();
    const keep = new KeepSender({ uow: cleanup.uow, clock });
    const hash = fakeSenderHash(ACCOUNT_1, "promo@example.com");
    expect((await keep.execute(WS_A, ACCOUNT_1, hash)).ok).toBe(true);
    expect((await keep.execute(WS_A, ACCOUNT_1, hash)).ok).toBe(true);
    const propose = new ProposeSuggestions({ uow: cleanup.uow, clock });
    const made = unwrap(await propose.execute({ workspaceId: WS_A, accountId: ACCOUNT_1 }, live()));
    expect(made).toEqual([]);
  });
});

describe("a learned type", () => {
  // Guards: a person's correction ("this sender is a promotion") turning mail that needs them into a cleanup candidate (ADR 0012).
  it("never makes an email that carries a protecting signal a candidate, whatever type the rule gave it", async () => {
    const cleanup = createInMemoryCleanup();
    const learned = (n: number, signals: string[]) =>
      [
        n,
        {
          category: "promotion",
          message: { from: "friend@example.com", hasListUnsubscribe: false, savedCount: 0 },
          reason: "learned",
          confidence: 1,
          signals,
        },
      ] as const;
    await cleanup.seed(
      Object.fromEntries([learned(1, []), learned(2, []), learned(3, ["needs-reply"])]),
    );
    const propose = new ProposeSuggestions({ uow: cleanup.uow, clock: fakeClock() });
    const made = unwrap(await propose.execute({ workspaceId: WS_A, accountId: ACCOUNT_1 }, live()));
    expect(made).toEqual([]);
  });
});
