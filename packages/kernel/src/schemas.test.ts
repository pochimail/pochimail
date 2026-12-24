import { expect, it } from "vitest";
import { emailAddressSchema, messageIdSchema } from "./schemas.ts";

// Guards: a schema that lets an id through that the constructor refuses.
it("a branded id schema accepts what the constructor accepts and refuses the rest", () => {
  expect(messageIdSchema.safeParse("m-1").success).toBe(true);
  expect(messageIdSchema.safeParse("").success).toBe(false);
});

// Guards: mail silently lost because its sender's address is unusual.
it("accepts the unusual addresses real mail uses", () => {
  for (const address of [
    "x@пример.example",
    "news=daily@example.com",
    "shop&co@example.com",
    "josé@example.com",
    "a@my_host.example.com",
    "o'brien@example.com",
  ])
    expect(emailAddressSchema.safeParse(address).success, address).toBe(true);
});

// Guards: an address that carries a second header, recipient or name wherever it is written.
it("refuses anything that could end the address and start something else", () => {
  const breakers = ["\r", "\n", "\r\n", '"', "<", ">", ",", ";", " ", "\t", "\0", "\u202e", ":"];
  for (const breaker of breakers)
    for (const address of [`a${breaker}b@example.com`, `a@exa${breaker}mple.com`])
      expect(emailAddressSchema.safeParse(address).success, JSON.stringify(address)).toBe(false);
  for (const address of [
    "",
    "a",
    "a@b",
    "@b.example",
    "a@.example",
    "a@b..example",
    "a@b@c.example",
  ])
    expect(emailAddressSchema.safeParse(address).success, address).toBe(false);
  for (const inDomain of ["/", "?", "#", "%", "&", "="])
    expect(emailAddressSchema.safeParse(`a@b${inDomain}c.example`).success, inDomain).toBe(false);
  expect(emailAddressSchema.safeParse(`${"a".repeat(320)}@example.com`).success).toBe(false);
  for (const domain of ["-b.example", "b-.example", "b.-example", "b.example-", "a".repeat(254)])
    expect(emailAddressSchema.safeParse(`a@${domain}`).success, domain).toBe(false);
  expect(emailAddressSchema.safeParse(`a@${"a".repeat(250)}.example`).success).toBe(false);
  expect(emailAddressSchema.safeParse("a@_b_.my-host.example").success).toBe(true);
});
