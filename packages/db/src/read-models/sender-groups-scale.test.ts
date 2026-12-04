import { unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender } from "../test-support/harness.ts";

const MESSAGES = 6_000;
const SENDERS = 600;

describe("the review list on a few thousand messages", () => {
  // Guards: a list that scans or loads every message (it took seconds and ended in "could not load"): each page must be one indexed aggregate.
  it("reads a page of senders in well under a second, and pages through all of them", async () => {
    const h = harness();
    await put(
      h,
      Array.from({ length: MESSAGES }, (_, i) => mail(i + 1, { from: sender((i + 1) % SENDERS) })),
    );
    const at = new Date(0).toISOString();
    const { writer } = h.storage;
    writer.transaction(() => {
      const category = writer.prepare(
        "UPDATE message SET category = 'newsletter' WHERE workspace_id = ?",
      );
      category.run(WS_A);
      const derived = writer.prepare(
        "INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at) SELECT workspace_id, id, account_id, 'newsletter', '', 0.9, 'test', ? FROM message WHERE workspace_id = ?",
      );
      derived.run(at, WS_A);
    })();

    const query = {
      category: "newsletter",
      protectingSignals: ["needs-reply"],
      sort: "impact",
      limit: 51,
      offset: 0,
    } as const;
    const facts = h.uow.reads.mailboxFacts;
    const time = async <T>(run: () => Promise<T>) => {
      await run();
      const samples: number[] = [];
      let value = await run();
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        value = await run();
        samples.push(performance.now() - start);
      }
      return { ms: samples.sort((a, b) => a - b)[2] as number, value };
    };
    const review = await time(() => facts.senderGroups(WS_A, ACCOUNT_1, query));
    process.stderr.write(
      `[sender list, ${MESSAGES} messages] review page ${review.ms.toFixed(1)} ms\n`,
    );

    expect(unwrap(review.value)).toHaveLength(51);
    expect(review.ms).toBeLessThan(500);

    const seen = new Set<string>();
    for (let offset = 0; ; offset += 100) {
      const page = unwrap(
        await facts.senderGroups(WS_A, ACCOUNT_1, { ...query, limit: 100, offset }),
      );
      for (const g of page) seen.add(g.key);
      if (page.length < 100) break;
    }
    expect(seen.size).toBe(SENDERS);
  });
});
