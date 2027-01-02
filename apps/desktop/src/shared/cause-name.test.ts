// Guards: a log line that carries an error message, which can hold an address or a path, or drops the cause.
import { StorageError } from "@pochimail/kernel/errors";
import { describe, expect, it } from "vitest";
import { causeFields, causeName } from "./cause-name.ts";

describe("causeName", () => {
  it("gives the code, else the error name, and never the message", () => {
    const missing = Object.assign(new Error("open '/Users/someone'"), { code: "ENOENT" });
    expect(causeName(missing)).toBe("ENOENT");
    expect(causeName(new TypeError("someone@example.com"))).toBe("TypeError");
    expect(causeName("someone@example.com")).toBe("unknown");
  });

  it("gives a code only to an error that carries one of the app's", () => {
    expect(causeFields(new StorageError())).toEqual({ code: "storage.failed" });
    expect(causeFields(new TypeError("boom"))).toBeUndefined();
  });
});
