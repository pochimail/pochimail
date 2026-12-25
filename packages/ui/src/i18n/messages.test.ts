import { describe, expect, it } from "vitest";
import { fr } from "./fr.ts";
import { ja } from "./ja.ts";
import { messages } from "./messages.ts";

const catalogs = [messages, fr, ja];

describe("catalog copy (brief §6 › Voice, design › Writing)", () => {
  it("never writes 'mails' in any catalog (guards the old word creeping back)", () => {
    for (const catalog of catalogs)
      for (const message of Object.values(catalog))
        expect(message.text).not.toMatch(/(?<!e[-\u2011])\bmails\b/iu);
    expect(messages["overview.email.count"].text).toMatch(/\bemails\b/);
  });

  // Guards: Overview action buttons sharing one text, so six identical buttons say nothing about what opens.
  it("gives every Overview action button its own text, in every locale", () => {
    for (const catalog of catalogs) {
      const texts = Object.keys(catalog)
        .filter((key) => key.startsWith("overview.see."))
        .map((key) => catalog[key as keyof typeof catalog].text);
      expect(texts).toHaveLength(6);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
  // Guards: the pre-ADR-0012 "nothing is deleted" reassurance creeping back into the copy.
  it("uses {device} for the host instead of a literal Mac (guards copy that breaks on Windows)", () => {
    for (const catalog of catalogs)
      expect(catalog["overview.promise.device"].params).toContain("device");
    for (const message of Object.values(messages)) expect(message.text).not.toMatch(/\bMac\b/u);
  });

  // Guards: a footnote tied to category names instead of protecting signals (ADR 0012).
  it("says important-looking email is never pre-selected for you in every catalog", () => {
    expect(messages["overview.clean.never"].text).toMatch(/look important/u);
    expect(messages["overview.clean.never"].text).toMatch(/never selected/u);
    expect(fr["overview.clean.never"].text).toMatch(/semblent importants/u);
    expect(fr["overview.clean.never"].text).toMatch(/jamais sélectionnés/u);
    expect(ja["overview.clean.never"].text).toContain("重要そうなメール");
    expect(ja["overview.clean.never"].text).toContain("選択されません");
  });
  it("covers every English key with the same placeholders (guards an untranslated string)", () => {
    for (const catalog of catalogs)
      for (const key of Object.keys(messages) as (keyof typeof messages)[]) {
        expect(catalog[key].params).toEqual(messages[key].params);
        for (const param of messages[key].params)
          expect(catalog[key].text, `${key} dropped {${param}}`).toContain(`{${param}`);
      }
  });

  // Guards: the first step dropping where email stays, or the promise to ask before any change (ADR 0012, 0021).
  it("says on the first step that email stays here and nothing changes without a yes", () => {
    expect(messages["welcome.description"].text).toBe(
      "Your email stays on this {device}. I change nothing until you say yes.",
    );
    expect(fr["welcome.description"].text).toBe(
      "Vos e-mails restent sur votre {device}. Je ne change rien sans votre accord.",
    );
    expect(ja["welcome.description"].text).toBe(
      "メールはこの{device}の外に出ません。許可をもらうまで、何も変更しません。",
    );
  });
  it("keeps screen titles functional and never ships placeholder tokens (guards greeting titles)", () => {
    for (const catalog of catalogs) expect(catalog["overview.title"].params).toEqual([]);
    expect(messages["overview.title"].text).toBe("Overview");
    for (const catalog of catalogs)
      for (const message of Object.values(catalog)) expect(message.text).not.toMatch(/\[[A-Z]\]/u);
  });
});
