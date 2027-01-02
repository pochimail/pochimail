// Guards: malformed JSON on a 2xx Gmail response throwing SyntaxError out of the Result boundary.
import { AuthExpired, ProviderFailed } from "@pochimail/kernel/errors";
import { AccountId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { expect, it } from "vitest";
import { GmailClient } from "./client.ts";

const signal = { aborted: false, addEventListener() {}, removeEventListener() {} };

const clientAnswering = (status: number, body: string) =>
  new GmailClient({
    account: { id: unwrap(AccountId("acc_1")) },
    tokens: {
      token: async () =>
        ok({ token: "tok", expiresAt: new Date(Date.now() + 60_000).toISOString(), scopes: [] }),
      refresh: async () =>
        ok({ token: "tok", expiresAt: new Date(Date.now() + 60_000).toISOString(), scopes: [] }),
    },
    http: {
      perMinute: 60,
      request: async () => ok({ status, ok: status < 300, headers: {}, body }),
    },
  });

const errorOf = async (status: number, body: string) => {
  const result = await clientAnswering(status, body).call({ path: "profile", cost: 1, signal });
  return result.ok ? undefined : result.error;
};

it("returns ProviderFailed when a 2xx response body is not valid JSON", async () => {
  expect(await errorOf(200, "<html>captive portal</html>")).toBeInstanceOf(ProviderFailed);
});

// Guards: a person asked to sign in again for a fault signing in cannot mend, or never asked when it can.
it("asks for a new sign-in only for a missing permission, not for an API that is off", async () => {
  const refusal = (reason: string, detail: string) =>
    JSON.stringify({ error: { errors: [{ reason }], details: [{ reason: detail }] } });
  const off = await errorOf(403, refusal("accessNotConfigured", "SERVICE_DISABLED"));
  expect(off).toBeInstanceOf(ProviderFailed);
  expect(off?.message).toBe("Gmail answered 403 accessNotConfigured");
  expect(
    await errorOf(403, refusal("insufficientPermissions", "ACCESS_TOKEN_SCOPE_INSUFFICIENT")),
  ).toBeInstanceOf(AuthExpired);
});
