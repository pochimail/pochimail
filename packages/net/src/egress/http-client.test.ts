// Guards: outbound HTTP client accepting URLs with embedded credentials on allow-listed hosts.
import { expect, it } from "vitest";
import { createHttpClient, RequestFailedError } from "./http-client.ts";

it("rejects URLs containing embedded username or password", async () => {
  const client = createHttpClient({
    allowlist: {
      hosts: () => ["gmail.googleapis.com"],
      allows: () => true,
    },
    fetch: async () => {
      throw new Error("fetch must not be called");
    },
  });

  for (const url of [
    "https://user:pass@gmail.googleapis.com/gmail/v1/users/me/profile",
    "https://user@gmail.googleapis.com/gmail/v1/users/me/profile",
  ]) {
    const result = await client.request({ url });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBeInstanceOf(RequestFailedError);
    }
  }
});
