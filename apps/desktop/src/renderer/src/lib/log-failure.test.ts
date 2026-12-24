// Guards: a log line that carries an error message, which can hold an address or a path, or drops the cause.
import { afterEach, describe, expect, it, vi } from "vitest";
import { RpcError } from "#shared/ipc/protocol.ts";
import { logFailure } from "./log-failure.ts";

afterEach(() => vi.restoreAllMocks());

describe("logFailure", () => {
  it("logs the code or the error name, never the message", () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logFailure("a", new RpcError("TIMEOUT", "someone@example.com"));
    logFailure("b", new TypeError("someone@example.com"));
    logFailure("c", "someone@example.com");
    expect(logged.mock.calls).toEqual([
      ["[a]", "TIMEOUT"],
      ["[b]", "TypeError"],
      ["[c]", "UNKNOWN"],
    ]);
  });
});
