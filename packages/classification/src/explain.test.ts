// Guards: a reason code nobody can read, an explanation that names the sender, and free text passed off as a code.
import { describe, expect, it } from "vitest";
import { REASON_CODES, reasonCodeOf } from "./model/reason-code.ts";
import { decide } from "./rules/rule-engine.ts";
import { RULES_UNSURE_REASON } from "./rules/rules-classifier.ts";
import { explain } from "./use-cases/explain.ts";

describe("explain", () => {
  it("reads the first known code of a stored reason and ignores free text", () => {
    expect(explain({ reason: "heads.newsletter" }).reason).toBe("heads.newsletter");
    expect(explain({ reason: "ground-truth label; rules.bulk-headers" }).reason).toBe(
      "rules.bulk-headers",
    );
    expect(explain({ reason: "Looks like a note from Marie" }).reason).toBeNull();
  });

  it("every code the rules and the fallback can produce is in the closed set", () => {
    const produced = (
      [
        "transactional",
        "promotion",
        "newsletter",
        "notification",
        "automated",
        "person",
        "unknown",
      ] as const
    )
      .flatMap((sender) =>
        [false, true].map((hasListUnsubscribe) => decide({ hasListUnsubscribe, sender })?.reason),
      )
      .filter((r) => r !== undefined);
    for (const code of [...produced, RULES_UNSURE_REASON]) expect(REASON_CODES).toContain(code);
    expect(reasonCodeOf(RULES_UNSURE_REASON)).toBe("rules.unsure");
  });

  it("carries codes only, with signals sorted and unique", () => {
    const e = explain({
      reason: "learned",
      signals: ["needs-reply", "has-document", "needs-reply"],
    });
    expect(e).toEqual({ reason: "learned", signals: ["has-document", "needs-reply"] });
  });
});
