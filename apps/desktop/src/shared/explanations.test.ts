// Guards: a model tier with no words in one language, and an explanation that carries a sender, address or subject.
import { explain } from "@pochimail/classification/use-cases/explain";
import { t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it } from "vitest";

const LOCALES = ["en", "fr", "ja"] as const;

describe("explanations", () => {
  it("every tier has a message in en, fr and ja", () => {
    const keys = ["explain.tier.T0", "explain.tier.T1", "explain.tier.T2"] as const;
    for (const locale of LOCALES)
      for (const key of keys) {
        const text = t(key, undefined, { locale });
        expect(text, `${locale} ${key}`).not.toBe(key);
        expect(text.length, `${locale} ${key}`).toBeGreaterThan(3);
      }
    expect(t("explain.tier.T0", undefined, { locale: "ja" })).not.toBe(
      t("explain.tier.T0", undefined, { locale: "en" }),
    );
  });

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
