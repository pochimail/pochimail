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

  it("promises local processing, not storage, in the Connect privacy promise", () => {
    expect(messages["connect.promise.local.title"].text).toBe(
      "Your email is only processed on this {device}.",
    );
    expect(fr["connect.promise.local.title"].text).toBe(
      "Vos e-mails sont traités uniquement sur votre {device}.",
    );
    expect(ja["connect.promise.local.title"].text).toBe(
      "メールはこの{device}の中だけで処理します。",
    );
    for (const catalog of catalogs)
      expect(catalog["connect.promise.local.title"].params).toContain("device");
  });
  it("keeps screen titles functional and never ships placeholder tokens (guards greeting titles)", () => {
    for (const catalog of catalogs) expect(catalog["overview.title"].params).toEqual([]);
    expect(messages["overview.title"].text).toBe("Overview");
    for (const catalog of catalogs)
      for (const message of Object.values(catalog)) expect(message.text).not.toMatch(/\[[A-Z]\]/u);
  });

  // Guards: the first step dropping the promise to ask before any change (ADR 0012, 0021).
  it("promises to start read-only and ask before the first change in every catalog", () => {
    expect(messages["connect.promise.readOnly.body"].text).toBe(
      "I ask before my first change, and you can undo it.",
    );
    expect(fr["connect.promise.readOnly.body"].text).toBe(
      "Je demande avant mon premier changement, et vous pouvez l’annuler.",
    );
    expect(ja["connect.promise.readOnly.body"].text).toBe(
      "最初の変更の前に確認します。変更は元に戻せます。",
    );
  });
});
