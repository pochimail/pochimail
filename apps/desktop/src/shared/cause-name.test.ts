// Guards: a log line that carries an error message, which can hold an address or a path, or drops the cause.
import { describe, expect, it } from "vitest";
import { causeName } from "./cause-name.ts";

describe("causeName", () => {
  it("gives the code, else the error name, and never the message", () => {
    const missing = Object.assign(new Error("open '/Users/someone'"), { code: "ENOENT" });
    expect(causeName(missing)).toBe("ENOENT");
    expect(causeName(new TypeError("someone@example.com"))).toBe("TypeError");
    expect(causeName("someone@example.com")).toBe("unknown");
  });
});
