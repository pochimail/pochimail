// Guards: malformed JSON on a 2xx Gmail response throwing SyntaxError out of the Result boundary.
import { ProviderFailed } from "@pochimail/kernel/errors";
import { AccountId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { GmailClient } from "./client.ts";

const signal = { aborted: false, addEventListener() {}, removeEventListener() {} };

it("returns ProviderFailed when a 2xx response body is not valid JSON", async () => {
  const client = new GmailClient({
    account: { id: unwrap(AccountId("acc_1")) },
    tokens: {
      token: async () =>
        ok({ token: "tok", expiresAt: new Date(Date.now() + 60_000).toISOString(), scopes: [] }),
      refresh: async () =>
        ok({ token: "tok", expiresAt: new Date(Date.now() + 60_000).toISOString(), scopes: [] }),
    },
    http: {
      request: async () =>
        ok({ status: 200, ok: true, headers: {}, body: "<html>captive portal</html>" }),
    },
  });

  const result = await client.call({ path: "profile", cost: 1, signal });
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.error).toBeInstanceOf(ProviderFailed);
  }
});
