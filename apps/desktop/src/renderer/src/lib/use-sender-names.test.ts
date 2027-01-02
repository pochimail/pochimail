import { setLocale, t } from "@pochimail/ui/i18n/format.ts";
import { describe, expect, it } from "vitest";
import { senderLabel } from "./use-sender-names.ts";

setLocale("en");

const sender = { accountId: "a1", messageId: "m1", domain: "shop.example" };
const read = (name: string | undefined, settled: boolean) => ({ nameOf: () => name, settled });

describe("senderLabel", () => {
  // Guards: a row naming the wrong thing while names are read, or after none was found.
  it.each([
    ["the name", sender, read("Ada", true), "Ada"],
    ["a wait mark while names are read", sender, read(undefined, false), "…"],
    ["the domain where there is no name", sender, read(undefined, true), "shop.example"],
    ["an unknown sender", { ...sender, domain: null }, read(undefined, true), "Unknown sender"],
  ])("says %s", (_, from, names, label) => {
    expect(senderLabel(from, names, t)).toBe(label);
  });
});
