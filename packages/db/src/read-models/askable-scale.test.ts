import { PROTECTING_SIGNALS } from "@pochimail/cleanup/policies/labels";
import { ok, unwrap } from "@pochimail/kernel/result";
import { ACCOUNT_1, makeActionLog, WS_A } from "@pochimail/testing/fixtures";
import { describe, expect, it } from "vitest";
import { harness, mail, put, sender, T0 } from "../test-support/harness.ts";

const MESSAGES = 10_000;
const SENDERS = 100;
const LOG_ROWS = 100;
const IDS_PER_ROW = 10;

describe("the sender to ask about on 10,000 messages with a filled action log", () => {
  // Guards: the action log being read again for every message, which freezes the worker for tens of seconds.
  it("is found inside its budget and leaves out the mail already in the log", {
    timeout: 120_000,
  }, async () => {
    const h = harness();
    const messages = Array.from({ length: MESSAGES }, (_, i) =>
      mail(i + 1, { from: sender(i % SENDERS), opened: false }),
    );
    await put(h, messages);
    h.storage.writer.prepare("UPDATE message SET category = 'newsletter'").run();
    h.storage.writer
      .prepare(
        "INSERT INTO derived (workspace_id, message_id, account_id, category, reason_code, confidence, model_version, derived_at) SELECT workspace_id, id, account_id, 'newsletter', '', 0.9, 'test', ? FROM message",
      )
      .run(new Date(T0).toISOString());
    unwrap(
      await h.uow.run(async (tx) => {
        for (let row = 0; row < LOG_ROWS; row++) {
          const messageIds = messages
            .slice(row * IDS_PER_ROW, (row + 1) * IDS_PER_ROW)
            .map((message) => message.id);
          unwrap(
            await tx.repositories.actionLog.append(
              makeActionLog(row, {
                outcome: "failed",
                command: { kind: "archive", messageIds },
                inverse: null,
              }),
            ),
          );
        }
        return ok(undefined);
      }),
    );

    const start = performance.now();
    const found = await h.uow.reads.mailboxFacts.askableSender(WS_A, [ACCOUNT_1], {
      categories: ["newsletter"],
      protectingSignals: PROTECTING_SIGNALS,
      newestAfter: new Date(0).toISOString(),
      min: 1,
      except: [],
    });
    const ms = performance.now() - start;
    process.stderr.write(`[askable sender, ${MESSAGES} messages] ${ms.toFixed(0)} ms\n`);

    expect(unwrap(found)?.emails).toBe(MESSAGES / SENDERS - (LOG_ROWS * IDS_PER_ROW) / SENDERS);
    expect(ms).toBeLessThan(2_000);
  });
});
