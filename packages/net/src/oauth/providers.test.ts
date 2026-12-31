import { expect, it } from "vitest";
import { MissingClientConfig } from "./errors.ts";
import {
  clientIdFrom,
  type OAuthProviderConfig,
  scopesFor,
  scopeUpgradeNeeded,
} from "./providers.ts";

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

it("raising the tier from read to modify asks for a new consent (guards acting without the write scope)", () => {
  const example = config("example");
  const grantedForRead = scopesFor(example, "read");
  expect(scopeUpgradeNeeded(example, grantedForRead, "read")).toBe(false);
  expect(scopeUpgradeNeeded(example, grantedForRead, "modify")).toBe(true);
  expect(scopeUpgradeNeeded(example, scopesFor(example, "modify"), "modify")).toBe(false);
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
