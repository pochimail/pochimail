import { describe, expect, it } from "vitest";
import { senderName } from "./sender-name.ts";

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
});
