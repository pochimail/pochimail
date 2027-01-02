import { describe, expect, it } from "vitest";
import { companyOf } from "./company-of.ts";

describe("companyOf", () => {
  // Guards: a company losing its list of emails, or a person at a free mail host getting one.
  it.each([
    ["a company sender", "d:shop.example", "shop.example", "shop.example"],
    ["a company sender with no domain", "d:", null, undefined],
    ["a person", "a:someone", "example.com", undefined],
  ])("%s", (_, senderKey, domain, company) => {
    expect(companyOf({ senderKey, domain })).toBe(company);
  });
});
