import { expect, it } from "vitest";
import { MissingClientConfig } from "./errors.ts";
import { clientIdFrom, lacksMailAccess, type OAuthProviderConfig } from "./providers.ts";

const config = (id: string): OAuthProviderConfig => ({
  id,
  accountProvider: id,
  clientIdEnv: `${id.toUpperCase()}_CLIENT_ID`,
  authorizeUrl: "https://sign-in.example/authorize",
  tokenUrl: "https://sign-in.example/token",
  revokeUrl: null,
  authorizationParams: {},
  scopes: { read: ["openid", "mail.read"], modify: ["openid", "mail.write"] },
});

it("a sign-in without the mail scope is told apart (guards connecting a mailbox that cannot be read)", () => {
  const example = { ...config("example"), mailScope: "mail.write" };
  expect(lacksMailAccess(example, ["openid"])).toBe(true);
  expect(lacksMailAccess(example, ["openid", "mail.write"])).toBe(false);
  for (const form of [
    "Mail.Write",
    "https://api.example/mail.write",
    "https%3A%2F%2Fapi.example%2Fmail.write",
  ])
    expect(lacksMailAccess(example, [form])).toBe(false);
  // An account stored with no scopes says nothing either way.
  expect(lacksMailAccess(example, [])).toBe(false);
  expect(lacksMailAccess(config("example"), ["openid"])).toBe(false);
});

it("a missing client id is a typed error naming the provider (guards a hard-coded client id or a crash)", () => {
  const missing = clientIdFrom(config("example"), {});
  expect(missing.ok).toBe(false);
  if (!missing.ok) {
    expect(missing.error).toBeInstanceOf(MissingClientConfig);
    expect(missing.error.provider).toBe("example");
  }
  expect(clientIdFrom(config("example"), { EXAMPLE_CLIENT_ID: "  " }).ok).toBe(false);
  expect(clientIdFrom(config("example"), { EXAMPLE_CLIENT_ID: " fork-client-id " })).toEqual({
    ok: true,
    value: "fork-client-id",
  });
});
