import { describe, expect, it } from "vitest";
import { senderAccountMail, senderDomain, senderName } from "./sender-name.ts";

describe("senderName", () => {
  // Guards: a screen that shows a whole address, or an encoded name as raw text.
  it("gives the display name, else only the domain, and decodes encoded names", () => {
    expect(senderName('"Pat Example" <pat@example.org>')).toBe("Pat Example");
    expect(senderName("Shop <no-reply@shop.example>")).toBe("Shop");
    expect(senderName("<no-reply@shop.example>")).toBe("shop.example");
    expect(senderName("pat@example.org")).toBe("example.org");
    expect(senderName("=?UTF-8?B?Q2Fmw6k=?= <a@b.example>")).toBe("Café");
    expect(senderName("=?utf-8?Q?Caf=C3=A9_Noir?= <a@b.example>")).toBe("Café Noir");
    expect(senderName("")).toBe("");
  });

  // Guards: several nameless people of one free mail host all shown as the host.
  it("gives a nameless sender of a free mail host by address", () => {
    expect(senderName("<pat@gmail.com>")).toBe("pat@gmail.com");
    expect(senderName("pat@docomo.ne.jp")).toBe("pat@docomo.ne.jp");
  });
});

describe("senderDomain", () => {
  // Guards: one company listed once per address (the same sender shown three times).
  it("gives the company's domain for every address of it, and never the address", () => {
    expect(senderDomain('"WaniKani" <hello@wanikani.com>')).toBe("wanikani.com");
    expect(senderDomain("news@mail.wanikani.com")).toBe("wanikani.com");
    expect(senderDomain("Shop <a@shop.example.co.uk>")).toBe("example.co.uk");
    expect(senderDomain("")).toBe("");
  });
});

describe("senderAccountMail", () => {
  // Guards: the flag read from the display name instead of the address.
  it("reads the address, not the display name", () => {
    expect(senderAccountMail("Bank <security@bank.example>")).toBe(true);
    expect(senderAccountMail("Security <news@bank.example>")).toBe(false);
  });
});
