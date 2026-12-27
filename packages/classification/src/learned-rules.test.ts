// Guards: a correction that does not decide the sender's next mail, a rule that beats nothing, and an unknown sender learning.

import { NotFound, StorageError } from "@pochimail/kernel/errors";
import type { MessageId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { describe, expect, it } from "vitest";
import type { Classifier } from "./ports/classifier.ts";
import type { SenderHashSource } from "./ports/sender-hash-source.ts";
import { createLearnedClassifier, putLearnedFirst } from "./rules/learned-layer.ts";
import { createInMemoryClassification } from "./testing/in-memory-classification.ts";
import { createInMemoryLearnedRules } from "./testing/in-memory-learned-rules.ts";
import { learnedRuleContract } from "./testing/learned-rule-contract.ts";
import { ACCOUNT_1, live, makeMessage, WS_A } from "./testing/samples.ts";
import { MoveToType } from "./use-cases/move-to-type.ts";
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

describe("MoveToType", () => {
  // Guards: a move that files the email but teaches nothing, or teaches without filing; and one that cannot be taken back.
  it("files the email under the new type with reason learned, teaches the sender, and says where it was", async () => {
    const c = createInMemoryClassification();
    await c.seed({ 1: { message: { from: "news@example.com" }, category: "newsletter" } });
    const rules = createInMemoryLearnedRules();
    const hashes = { "msg-1": "h-news" };
    const move = new MoveToType({
      uow: c.uow,
      correction: new RecordCorrection({ rules, senders: senders(hashes), clock }),
      clock,
    });
    const done = unwrap(await move.execute(WS_A, "msg-1" as MessageId, "personal", live()));
    expect(done.previous).toBe("newsletter");
    const row = unwrap(await c.uow.reads.derived.get(WS_A, "msg-1" as MessageId));
    expect([row.category, row.reason, row.confidence]).toEqual(["personal", "learned", 1]);
    expect(
      unwrap(await c.uow.reads.messages.countByType(WS_A, [ACCOUNT_1])).classified.personal,
    ).toBe(1);
    expect(rules.all().map((r) => [r.senderHash, r.type])).toEqual([["h-news", "personal"]]);
    unwrap(await move.execute(WS_A, "msg-1" as MessageId, "newsletter", live()));
    expect(rules.all().map((r) => r.type)).toEqual(["newsletter"]);
  });

  // Guards: MoveToType losing a correction failure or falsely reporting the committed move as failed.
  it("keeps the move successful and reports the correction error code separately", async () => {
    const c = createInMemoryClassification();
    await c.seed({ 1: { message: { from: "news@example.com" }, category: "newsletter" } });
    const failing = new StorageError("disk full");
    const move = new MoveToType({
      uow: c.uow,
      correction: {
        execute: async () => err(failing),
      } as unknown as RecordCorrection,
      clock,
    });
    const result = await move.execute(WS_A, "msg-1" as MessageId, "personal", live());
    expect(result).toEqual(ok({ previous: "newsletter", correctionError: "storage.failed" }));
  });
});
