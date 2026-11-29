// Guards: a correction that does not decide the sender's next mail, a rule that beats nothing, and an unknown sender learning.

import { NotFound } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { Classifier } from "./ports/classifier.ts";
import type { SenderHashSource } from "./ports/sender-hash-source.ts";
import { createLearnedClassifier, putLearnedFirst } from "./rules/learned-layer.ts";
import { createInMemoryLearnedRules } from "./testing/in-memory-learned-rules.ts";
import { learnedRuleContract } from "./testing/learned-rule-contract.ts";
import { ACCOUNT_1, live, makeMessage, WS_A } from "./testing/samples.ts";
import { RecordCorrection } from "./use-cases/record-correction.ts";

learnedRuleContract(() => createInMemoryLearnedRules());

const senders = (hashes: Record<string, string>): SenderHashSource => ({
  senderOf: async (_ws, id) =>
    hashes[id] === undefined
      ? err(new NotFound("Message"))
      : ok({ accountId: ACCOUNT_1, senderHash: hashes[id] }),
});
const clock = { now: () => new Date("2026-11-29T10:00:00.000Z") };
const fixed = (category: "personal" | "promotion", reason: string): Classifier => ({
  classify: async (messages) =>
    ok(messages.map((m) => ({ messageId: m.id, category, confidence: 0.6, reasons: [reason] }))),
});

describe("learned rules", () => {
  it("after a correction the same sender's next message is decided by the rule, with reason learned, and the rest by the next layer", async () => {
    const rules = createInMemoryLearnedRules();
    const hashes = { "msg-1": "h-news", "msg-2": "h-news", "msg-3": "h-other" };
    unwrap(
      await new RecordCorrection({ rules, senders: senders(hashes), clock }).execute(
        WS_A,
        "msg-1" as MessageId,
        "promotion",
      ),
    );
    const layered = putLearnedFirst(
      createLearnedClassifier({ workspaceId: WS_A, rules, senders: senders(hashes) }),
      fixed("personal", "heads.personal"),
    );
    const out = unwrap(await layered.classify([makeMessage(3), makeMessage(2)], live()));
    expect(out.map((c) => [c.messageId, c.category, c.reasons[0]])).toEqual([
      ["msg-2", "promotion", "learned"],
      ["msg-3", "personal", "heads.personal"],
    ]);
  });

  it("an unknown sender learns nothing, and a failing next layer fails only mail that needed it", async () => {
    const rules = createInMemoryLearnedRules();
    const refused = await new RecordCorrection({
      rules,
      senders: senders({ "msg-1": "" }),
      clock,
    }).execute(WS_A, "msg-1" as MessageId, "newsletter");
    expect(refused.ok).toBe(false);
    expect(rules.all()).toEqual([]);

    unwrap(
      await new RecordCorrection({ rules, senders: senders({ "msg-2": "h" }), clock }).execute(
        WS_A,
        "msg-2" as MessageId,
        "newsletter",
      ),
    );
    const down: Classifier = { classify: async () => err(new NotFound("down")) };
    const layered = putLearnedFirst(
      createLearnedClassifier({ workspaceId: WS_A, rules, senders: senders({ "msg-2": "h" }) }),
      down,
    );
    expect((await layered.classify([makeMessage(2)], live())).ok).toBe(true);
    expect((await layered.classify([makeMessage(2), makeMessage(9)], live())).ok).toBe(false);
  });
});
