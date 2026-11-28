// Guards: a reason code or signal with no words in one language, and an explanation that carries a sender, address or subject.
import { REASON_CODES } from "@pochimail/classification/model/reason-code";
import { SIGNAL_KINDS } from "@pochimail/classification/model/signal";
import { explain } from "@pochimail/classification/use-cases/explain";
import { t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it } from "vitest";

const LOCALES = ["en", "fr", "ja"] as const;

describe("explanations", () => {
  it("every reason code, signal and tier has a message in en, fr and ja", () => {
    const keys = [
      ...REASON_CODES.map((code) => `explain.reason.${code}`),
      ...SIGNAL_KINDS.map((kind) => `explain.signal.${kind}`),
      ...["T0", "T1", "T2"].map((tier) => `explain.tier.${tier}`),
    ] as const;
    for (const locale of LOCALES)
      for (const key of keys) {
        const text = t(key as never, undefined, { locale });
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
