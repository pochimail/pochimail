import { describe, expect, it } from "vitest";
import { fr } from "./fr.ts";
import { ja } from "./ja.ts";
import { messages } from "./messages.ts";

const catalogs = [messages, fr, ja];

describe("catalog copy (brief §6 › Voice, design › Writing)", () => {
  it("never writes 'mails' in any catalog (guards the old word creeping back)", () => {
    for (const catalog of catalogs)
      for (const message of Object.values(catalog)) expect(message.text).not.toMatch(/\bmails\b/iu);
    expect(messages["overview.email.count"].text).toMatch(/\bemails\b/);
  });

  // Guards: each Overview action button naming only "Review", so five identical buttons say nothing about what opens.
  it("names what opens on every Overview action button, in every locale", () => {
    for (const catalog of catalogs)
      for (const key of Object.keys(catalog).filter((k) => k.startsWith("overview.see."))) {
        expect(catalog[key as keyof typeof catalog].params).toEqual(["count"]);
      }
    expect(messages["overview.see.promotions"].text).toContain("promotion");
  });
  // Guards: the pre-ADR-0012 "nothing is deleted" reassurance creeping back into the copy (#114).
  it("drops the 'nothing is deleted' reassurance from the summary, notifications and setup copy", () => {
    expect(messages["summary.sentence"].text).not.toMatch(/nothing was deleted/i);
    expect(fr["summary.sentence"].text).not.toMatch(/rien n’a été supprimé/i);
    expect(ja["summary.sentence"].text).not.toContain("削除したものはありません");
    expect(messages["setup.invariants"].text).not.toMatch(/never delete/i);
    expect(fr["setup.invariants"].text).not.toMatch(/ne supprime jamais rien/i);
    expect(ja["setup.invariants"].text).not.toContain("何も削除せず");
  });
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
      "Your email is only processed on this {device}",
    );
    expect(fr["connect.promise.local.title"].text).toBe(
      "Vos emails sont traités uniquement sur votre {device}",
    );
    expect(ja["connect.promise.local.title"].text).toBe("メールはこの{device}の中だけで処理します");
    for (const catalog of catalogs)
      expect(catalog["connect.promise.local.title"].params).toContain("device");
  });
  it("keeps screen titles functional and never ships placeholder tokens (guards greeting titles)", () => {
    for (const catalog of catalogs) expect(catalog["overview.title"].params).toEqual([]);
    expect(messages["overview.title"].text).toBe("Overview");
    for (const catalog of catalogs)
      for (const message of Object.values(catalog)) expect(message.text).not.toMatch(/\[[A-Z]\]/u);
  });

  // Guards: the connect promise reverting to permission phrasing or dropping the approval guarantee.
  it("frames the delete promise as user control in every catalog", () => {
    expect(messages["connect.promise.delete.title"].text).toBe("You keep the control");
    expect(fr["connect.promise.delete.title"].text).toBe("Vous gardez le contrôle");
    expect(ja["connect.promise.delete.title"].text).toBe("主導権はあなたにあります");
    expect(messages["connect.promise.delete.body"].text).toBe(
      "Nothing is deleted without your approval. Deleted emails go to the Trash, and you can undo.",
    );
    expect(fr["connect.promise.delete.body"].text).toBe(
      "Rien n’est supprimé sans votre accord. Les emails supprimés vont dans la corbeille, et vous pouvez annuler.",
    );
    expect(ja["connect.promise.delete.body"].text).toBe(
      "ご承認なしに削除はしません。削除したメールはゴミ箱に入り、元に戻せます。",
    );
  });
});
