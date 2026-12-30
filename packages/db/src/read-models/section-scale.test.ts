import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender } from "../test-support/harness.ts";

const MESSAGES = 100_000;
const SENDERS = 2_000;

describe("a cleanup section on 100,000 messages", () => {
  // Guards: Pochi's line, a group page or "act on all sure" turning into a per-sender or per-message read at mailbox scale.
  it("reads the section totals, a group page and the sure mail each inside its budget", {
    timeout: 120_000,
  }, async () => {
    const h = harness();
    await put(
      h,
      Array.from({ length: MESSAGES }, (_, i) =>
        mail(i + 1, { from: sender((i + 1) % SENDERS), opened: ((i + 1) % SENDERS) % 3 === 0 }),
      ),
    );
    const { writer } = h.storage;
    writer.transaction(() => {
      writer.prepare("UPDATE message SET category = 'newsletter' WHERE workspace_id = ?").run(WS_A);
      writer
        .prepare(
          "INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at) SELECT workspace_id, id, account_id, 'newsletter', '', 0.9, 'test', ? FROM message WHERE workspace_id = ?",
        )
        .run(new Date(0).toISOString(), WS_A);
    })();

    const facts = h.uow.reads.mailboxFacts;
    const section = { category: "newsletter", protectingSignals: PROTECTING_SIGNALS } as const;
    const time = async <T>(run: () => Promise<T>) => {
      let value = await run();
      const samples: number[] = [];
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        value = await run();
        samples.push(performance.now() - start);
      }
      return { ms: samples.sort((a, b) => a - b)[2] as number, value };
    };
    const totals = await time(() =>
      facts.confidenceTotals(WS_A, [ACCOUNT_1], { ...section, except: [] }),
    );
    const page = await time(() =>
      facts.senderGroups(WS_A, ACCOUNT_1, {
        ...section,
        sort: "volume",
        limit: 51,
        offset: 0,
        confidence: "sure",
      }),
    );
    const sure = await time(() =>
      facts.messageIdsOfConfidence(WS_A, ACCOUNT_1, {
        ...section,
        confidence: "sure",
        except: [],
        limit: 20_001,
      }),
    );
    process.stderr.write(
      `[section, ${MESSAGES} messages] totals ${totals.ms.toFixed(0)} ms; sure page ${page.ms.toFixed(0)} ms; sure ids ${sure.ms.toFixed(0)} ms\n`,
    );

    const all = unwrap(totals.value);
    expect(Object.values(all).reduce((sum, t) => sum + t.emails, 0)).toBe(MESSAGES);
    expect(all.sure.senders + all.call.senders).toBe(SENDERS);
    expect(all.sure.emails).toBeGreaterThan(20_001);
    expect(unwrap(page.value).every((g) => g.confidence === "sure")).toBe(true);
    expect(unwrap(sure.value)).toHaveLength(20_001);
    expect(totals.ms).toBeLessThan(2_000);
    expect(page.ms).toBeLessThan(2_000);
    expect(sure.ms).toBeLessThan(3_000);

    // One company with 100 senders and 5,000 emails.
    writer
      .prepare(
        "UPDATE sender_domain SET domain = 'big.example' WHERE rowid IN (SELECT rowid FROM sender_domain LIMIT 100)",
      )
      .run();
    const company = await time(async () => {
      const mailed = await h.uow.reads.connections.summary(WS_A, [ACCOUNT_1], "big.example");
      const senders = await facts.senderGroups(WS_A, ACCOUNT_1, {
        ...section,
        domain: "big.example",
        sort: "volume",
        limit: 500,
        offset: 0,
      });
      return { mailed: unwrap(mailed), senders: unwrap(senders) };
    });
    process.stderr.write(`[company, ${MESSAGES} messages] ${company.ms.toFixed(0)} ms\n`);
    expect(company.value.mailed.emails).toBe(5_000);
    expect(company.value.senders).toHaveLength(100);
    expect(company.ms).toBeLessThan(2_000);
  });
});
