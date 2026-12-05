import { describe, expect, it } from "vitest";
import { gmailSearchSchema, gmailSearchUrl, isGmailSearchUrl } from "./gmail-search.ts";

describe("Gmail search link", () => {
  // Guards: Open in Gmail launching any other host, path or query, or a link built from a sender address (ADR 0014).
  it("builds one encoded search URL, and accepts nothing it did not build", () => {
    const url = gmailSearchUrl({ account: "owner+test@example.test", domain: "news.example" });
    expect(url).toBe(
      "https://mail.google.com/mail/u/owner%2Btest%40example.test/#search/from%3Anews.example",
    );
    expect(isGmailSearchUrl(url)).toBe(true);
    for (const bad of [
      "https://mail.google.com.evil.test/mail/u/a%40b.c/#search/from%3Anews.example",
      "https://mail.google.com/mail/u/a%40b.c/?x=1#search/from%3Anews.example",
      "https://mail.google.com/mail/u/a%40b.c/#search/from%3Aperson%40news.example",
      "https://mail.google.com:8443/mail/u/a%40b.c/#search/from%3Anews.example",
      "http://mail.google.com/mail/u/a%40b.c/#search/from%3Anews.example",
      "https://mail.google.com/mail/u/a%40b.c/#inbox",
      "javascript:alert(1)",
    ])
      expect(isGmailSearchUrl(bad)).toBe(false);
    expect(
      gmailSearchSchema.safeParse({ account: "a@b.c", domain: "x@news.example" }).success,
    ).toBe(false);
  });
});
