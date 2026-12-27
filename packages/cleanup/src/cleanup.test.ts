// Guards: a protected sender proposed for cleanup, an Overview figure that drifts, and a lost or phantom event.
import { unwrap } from "@pochimail/kernel/result";
import { fakeSenderHash } from "@pochimail/kernel/testing/fake-sender-hash";
import { describe, expect, it } from "vitest";
import { createSuggestion } from "./model/suggestion.ts";
import { digestContract } from "./testing/digest-contract.ts";
import { digestStateContract } from "./testing/digest-state-contract.ts";
import { createInMemoryCleanup } from "./testing/in-memory-cleanup.ts";
import { createInMemoryServiceReads } from "./testing/in-memory-service-reads.ts";
import { ACCOUNT_1, live, makeSuggestion, WS_A } from "./testing/samples.ts";
import { serviceReadsContract } from "./testing/service-reads-contract.ts";
import { suggestionRepositoryContract } from "./testing/suggestion-repository-contract.ts";
import { suggestionsContract } from "./testing/suggestions-contract.ts";
import { GetOverview } from "./use-cases/get-overview.ts";
import { KeepSender } from "./use-cases/keep-sender.ts";
import { ProposeSuggestions } from "./use-cases/propose-suggestions.ts";
import { UnkeepSender } from "./use-cases/unkeep-sender.ts";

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
serviceReadsContract(async (seed) => createInMemoryServiceReads(seed));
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
    expect([overview.waiting, overview.deadlines, overview.important]).toEqual([1, 1, 1]);
    expect(overview.toReview).toBe(3);
  });

  // Guards: Overview figures counting unknown sizes or attachment facts, or inventing action totals.
  it("sums the stored attachment and size facts, leaving unknown rows out of the sums", async () => {
    const cleanup = createInMemoryCleanup();
    await cleanup.seed({
      1: { message: { size: 2_000_000_000, savedCount: 2, savedSize: 500_000_000 } },
      2: { message: { size: 1_000_000_000, savedCount: 1, savedSize: 700_000_000 } },
      3: {},
    });
    const overview = unwrap(
      await new GetOverview({ uow: cleanup.uow, clock: fakeClock() }).execute(WS_A, ACCOUNT_1),
    );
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

describe("removing Keep", () => {
  // Guards: a sender with no domain that stays kept, or losing another sender's Keep with it.
  it("removes it from a sender named by its hash and from no other", async () => {
    const cleanup = createInMemoryCleanup();
    const keep = new KeepSender({ uow: cleanup.uow, clock: fakeClock() });
    const [gone, stays] = ["gone@example.com", "stays@example.com"].map((from) =>
      fakeSenderHash(ACCOUNT_1, from),
    );
    for (const hash of [gone, stays]) unwrap(await keep.execute(WS_A, ACCOUNT_1, hash ?? ""));

    unwrap(await new UnkeepSender({ uow: cleanup.uow }).execute(WS_A, ACCOUNT_1, `s:${gone}`));

    const kept = async (hash = "") =>
      unwrap(await cleanup.uow.reads.keepRules.list(WS_A, ACCOUNT_1, hash)).length;
    expect([await kept(gone), await kept(stays)]).toEqual([0, 1]);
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
