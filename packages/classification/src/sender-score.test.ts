// Guards: a never-opened sender ranked under a read one, a Keep sender proposed again, and sender names reaching the result.
import type { Clock } from "@pochimail/kernel/clock";
import { ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { SenderStats } from "./model/sender-score.ts";
import type { SenderStatsSource } from "./ports/sender-stats-source.ts";
import { ACCOUNT_1, WS_A } from "./testing/samples.ts";
import { RankUselessSenders } from "./use-cases/rank-useless-senders.ts";

const NOW = new Date("2026-11-28T00:00:00Z");
const clock: Clock = { now: () => NOW };
const sender = (over: Partial<SenderStats> & { senderHash: string }): SenderStats => ({
  messages: 20,
  opened: 0,
  firstSeenAt: "2026-01-01T00:00:00Z",
  corrections: 0,
  kept: false,
  ...over,
});

const rank = async (...stats: SenderStats[]) => {
  const senders: SenderStatsSource = { forAccount: async () => ok(stats) };
  return unwrap(await new RankUselessSenders({ senders, clock }).execute(WS_A, ACCOUNT_1));
};

describe("RankUselessSenders", () => {
  it("a never-opened sender ranks above one that is often opened", async () => {
    const ranked = await rank(
      sender({ senderHash: "often", opened: 18 }),
      sender({ senderHash: "never", opened: 0 }),
      sender({ senderHash: "some", opened: 2 }),
    );
    expect(ranked.map((s) => s.senderHash)).toEqual(["never", "some"]);
  });

  it("a Keep sender is never proposed, however unread", async () => {
    const ranked = await rank(
      sender({ senderHash: "kept", kept: true }),
      sender({ senderHash: "other" }),
    );
    expect(ranked.map((s) => s.senderHash)).toEqual(["other"]);
  });

  it("a correction lowers the score, and a sender of two emails is not a pattern", async () => {
    const ranked = await rank(
      sender({ senderHash: "corrected", corrections: 2 }),
      sender({ senderHash: "few", messages: 2 }),
      sender({ senderHash: "plain" }),
    );
    expect(ranked.map((s) => s.senderHash)).toEqual(["plain"]);
  });

  it("the result holds hashes and counts only (no name or address)", async () => {
    const ranked = await rank(sender({ senderHash: "h1" }));
    expect(JSON.stringify(ranked)).not.toMatch(/@|example/);
    expect(ranked[0]?.reasons).toEqual(["20 of 20 emails never opened"]);
  });
});
