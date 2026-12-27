// Guards: a request that may have reached the server reported as never sent, so its move could be cancelled.
import { describe, expect, it } from "vitest";
import { RequestFailedError } from "./http-client.ts";

const failed = (cause: object) =>
  new RequestFailedError("failed", new TypeError("fetch failed", { cause })).unsent;
const system = (code: string, syscall?: string) =>
  Object.assign(new Error(code), { code, syscall });

describe("whether a failed request ever left", () => {
  it("is certain only when no connection was made", () => {
    expect(failed(system("ENOTFOUND", "getaddrinfo"))).toBe(true);
    expect(failed(system("ECONNREFUSED", "connect"))).toBe(true);
    expect(failed(system("UND_ERR_CONNECT_TIMEOUT"))).toBe(true);
    expect(failed(new AggregateError([system("ECONNREFUSED", "connect")]))).toBe(true);
    expect(failed(system("ECONNRESET", "read"))).toBe(false);
    expect(failed(system("EHOSTUNREACH", "write"))).toBe(false);
    expect(failed(system("UND_ERR_SOCKET"))).toBe(false);
    expect(new RequestFailedError().unsent).toBe(false);
  });
});
