// Guards: an explanation that carries a sender, address or subject.
import { explain } from "@pochimail/classification/use-cases/explain";
import { describe, expect, it } from "vitest";

describe("explanations", () => {
  it("the explanation of a decision holds codes only, never a name, address or subject", () => {
    const decision = {
      reason: "rules.newsletter-sender; Marie <marie@example.org> wrote 'Dinner'",
      signals: ["needs-reply"] as const,
    };
    const json = JSON.stringify(explain(decision));
    expect(json).toBe('{"reason":"rules.newsletter-sender","signals":["needs-reply"]}');
    expect(json).not.toMatch(/Marie|@|Dinner/);
  });
});
