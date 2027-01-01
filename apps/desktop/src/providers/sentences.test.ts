// Guards: a shared sentence reading wrong once a provider's name is put in it, in French or Japanese.

import { REGISTRATIONS } from "@pochimail/providers/registry";
import { t } from "@pochimail/ui/i18n/format.ts";
import { expect, it } from "vitest";

const names = REGISTRATIONS.flatMap((entry) => entry.accountName ?? []);
const vendors = REGISTRATIONS.flatMap((entry) => entry.vendor ?? []);

it("says the same can-change note for every provider", () => {
  expect(names).toEqual(["Gmail", "Outlook", "Yahoo Mail", "iCloud Mail"]);
  expect(names.map((provider) => t("accounts.canChange", { provider }, { locale: "fr" }))).toEqual([
    "Gmail · peut modifier",
    "Outlook · peut modifier",
    "Yahoo Mail · peut modifier",
    "iCloud Mail · peut modifier",
  ]);
  expect(t("accounts.canChange", { provider: "Gmail" }, { locale: "ja" })).toBe("Gmail・変更可");
});

it("names each vendor in French without elision and in Japanese with the right particle", () => {
  expect(vendors).toEqual(["Google", "Microsoft"]);
  for (const vendor of vendors) {
    expect(t("connect.waiting.say", { vendor }, { locale: "fr" })).toBe(
      `Connectez-vous sur la page de connexion ${vendor}.`,
    );
    expect(t("connect.waiting.say", { vendor }, { locale: "ja" })).toBe(
      `${vendor}のページでログインしてください。`,
    );
  }
  expect(
    t(
      "erase.body.byAccount",
      { device: "ordinateur", provider: "Outlook", account: "Microsoft" },
      { locale: "fr" },
    ),
  ).toContain("son accès à Outlook dans votre compte Microsoft.");
  expect(
    t(
      "erase.unrevoked",
      { vendor: "Google", addresses: "a@example.test", page: "example.test" },
      { locale: "ja" },
    ),
  ).toBe(
    "Googleで、a@example.testへのアクセス権がPochimailに残っている可能性があります。削除するには、example.testを開いてPochimailを選んでください。",
  );
});
