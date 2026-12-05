import { unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender } from "../test-support/harness.ts";

const MESSAGES = 100_000;
const SENDERS = 10_000;
/** The senders one `review.indexSenders` call fills. */
const BATCH = 100;

describe("the background fill on 100,000 messages", () => {
  // Guards: the fill's store reads growing with what is already filled, so a big mailbox fills slower each batch (about 7.5 s here).
  it("finds and records every sender without a domain inside its budget", {
    timeout: 300_000,
  }, async () => {
    const h = harness();
    await put(
      h,
      Array.from({ length: MESSAGES }, (_, i) => mail(i + 1, { from: sender((i + 1) % SENDERS) })),
    );
    const { writer } = h.storage;
    writer.transaction(() => {
      writer
        .prepare(
          "INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at) SELECT workspace_id, id, account_id, 'newsletter', '', 0.9, 'test', ? FROM message WHERE workspace_id = ?",
        )
        .run(new Date(0).toISOString(), WS_A);
      // Senders scanned before sync kept their domain.
      writer.prepare("DELETE FROM sender_domain").run();
    })();

    const facts = h.uow.reads.mailboxFacts;
    let filled = 0;
    const start = performance.now();
    for (;;) {
      const todo = unwrap(await facts.unindexedSenders(WS_A, ACCOUNT_1, BATCH));
      if (todo.length === 0) break;
      unwrap(
        await h.uow.run((tx) =>
          tx.repositories.senderDomains.record(
            WS_A,
            ACCOUNT_1,
            todo.map((u) => ({ senderHash: u.senderHash, domain: "filled.example" })),
          ),
        ),
      );
      filled += todo.length;
    }
    const ms = performance.now() - start;
    console.info(`fill of ${SENDERS} senders over ${MESSAGES} messages: ${Math.round(ms)} ms`);
    expect(filled).toBe(SENDERS);
    expect(ms).toBeLessThan(120_000);
  });
});
