import { CLEANABLE_LABELS } from "@pochimail/kernel/cleanable";
import { createCancelSource } from "@pochimail/kernel/common";
import { describe, expect, it } from "vitest";
import { AiUnavailable } from "../errors.ts";
import type { EmailType } from "../model/email-type.ts";
import type { Classifier } from "../ports/classifier.ts";
import { makeMessage } from "../testing/samples.ts";
import { createAppClassifier } from "./app-classifier.ts";
import { createLayeredClassifier } from "./layered-classifier.ts";
import { decide } from "./rule-engine.ts";
import { createRulesClassifier } from "./rules-classifier.ts";
import { senderHint } from "./sender-hints.ts";

const live = () => createCancelSource().signal;
const FALLBACK = { category: "personal", confidence: 0.3, reason: "rules.unsure" } as const;

const MAIL = [
  ["orders@shop.example.com", false, "transactional"],
  ["billing@cloud.example.com", false, "transactional"],
  ["newsletter@writers.example.org", true, "newsletter"],
  ["digest@weekly.example.org", true, "newsletter"],
  ["deals@store.example.net", true, "promotion"],
  ["noreply@github.com", false, "notification"],
  ["notifications@linkedin.com", true, "notification"],
  ["marie.dupont@gmail.com", false, "personal"],
  ["alex@hotmail.com", false, "personal"],
] as const;

describe("rules and layers on varied realistic mail", () => {
  it("spreads mail over the five types instead of one bucket (guards: all mail landing in notification)", async () => {
    const messages = MAIL.map(([from, hasListUnsubscribe], i) =>
      makeMessage(i, { from, hasListUnsubscribe }),
    );
    const classifier = createLayeredClassifier([createRulesClassifier()], FALLBACK);
    const result = await classifier.classify(messages, live());
    if (!result.ok) throw result.error;
    expect(result.value.map((c) => c.category)).toEqual(MAIL.map(([, , type]) => type));
  });

  it("hints a person on a free mail host unless the address says automated (guards a carrier's no-reply read as a person)", () => {
    expect(senderHint("pat@docomo.ne.jp")).toBe("person");
    expect(senderHint("noreply@docomo.ne.jp")).toBe("automated");
  });

  it("a person is never a newsletter, promotion or notification by rules alone (guards bulk header on a person)", async () => {
    const person = makeMessage(1, { from: "marie.dupont@gmail.com", hasListUnsubscribe: true });
    expect(decide({ hasListUnsubscribe: true, sender: "person" })).toBeUndefined();
    const result = await createRulesClassifier().classify([person], live());
    expect(result).toEqual({ ok: true, value: [] });
  });

  it("a no-reply address alone decides nothing (guards a bank alert or a code from no-reply becoming cleanable)", async () => {
    const result = await createRulesClassifier().classify(
      [makeMessage(1, { from: "no-reply@citybank.example.com" })],
      live(),
    );
    expect(result).toEqual({ ok: true, value: [] });
  });

  it("a device layer can protect mail but never make it cleanable (guards the model sending personal mail to cleanup)", async () => {
    const says = (category: EmailType): Classifier => ({
      classify: async (messages) => ({
        ok: true,
        value: messages.map((m) => ({
          messageId: m.id,
          category,
          confidence: 1,
          reasons: [`heads.${category}`],
        })),
      }),
    });
    const sorted = async (category: EmailType) => {
      const result = await createAppClassifier([says(category)]).classify(
        [makeMessage(1, { from: "unknown@odd.example.com" })],
        live(),
      );
      return result.ok ? result.value[0]?.reasons : result.error;
    };
    for (const category of CLEANABLE_LABELS)
      expect(await sorted(category)).toEqual(["rules.unsure"]);
    expect(await sorted("transactional")).toEqual(["heads.transactional"]);
  });

  it("a sender with mixed behaviour is not collapsed (guards one bulk mail making a person's mail a newsletter)", async () => {
    const from = "unknown@odd.example.com";
    const result = await createRulesClassifier().classify(
      [makeMessage(1, { from, hasListUnsubscribe: true }), makeMessage(2, { from })],
      live(),
    );
    expect(result).toEqual({ ok: true, value: [] });
  });

  it("a sender of N messages costs one decision (guards deciding per message)", async () => {
    let decisions = 0;
    const counting: typeof decide = (facts) => {
      decisions += 1;
      return decide(facts);
    };
    const same = [1, 2, 3, 4, 5].map((n) => makeMessage(n, { from: "orders@shop.example.com" }));
    const result = await createRulesClassifier(counting).classify(same, live());
    expect(result.ok && result.value).toHaveLength(5);
    expect(decisions).toBe(1);
  });

  it("an unavailable model layer leaves the rules' answers (guards a model outage emptying the scan)", async () => {
    const down: Classifier = { classify: async () => ({ ok: false, error: new AiUnavailable() }) };
    const messages = [
      makeMessage(1, { from: "deals@store.example.net", hasListUnsubscribe: true }),
    ];
    const result = await createLayeredClassifier(
      [createRulesClassifier(), down],
      FALLBACK,
    ).classify(messages, live());
    expect(result.ok && result.value[0]?.category).toBe("promotion");
  });
});
