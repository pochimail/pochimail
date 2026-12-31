import { expect, it } from "vitest";
import { MissingClientConfig } from "./errors.ts";
import { clientIdFrom, oauthProviderConfig, scopesFor, scopeUpgradeNeeded } from "./providers.ts";

it("the read tier asks for read scopes and the modify tier for write scopes (guards asking for write access nobody chose)", () => {
  const google = oauthProviderConfig("google");
  const microsoft = oauthProviderConfig("microsoft");

  expect(scopesFor(google, "read")).toContain("https://www.googleapis.com/auth/gmail.readonly");
  expect(scopesFor(google, "read")).not.toContain("https://www.googleapis.com/auth/gmail.modify");
  expect(scopesFor(google, "modify")).toContain("https://www.googleapis.com/auth/gmail.modify");
  expect(scopesFor(microsoft, "modify")).toContain("Mail.ReadWrite");
  expect(scopesFor(microsoft, "read")).toContain("Mail.Read");
});

it("raising the tier from read to modify asks for a new consent (guards acting without the write scope)", () => {
  const google = oauthProviderConfig("google");
  const grantedForRead = scopesFor(google, "read");
  expect(scopeUpgradeNeeded(google, grantedForRead, "read")).toBe(false);
  expect(scopeUpgradeNeeded(google, grantedForRead, "modify")).toBe(true);
  expect(scopeUpgradeNeeded(google, scopesFor(google, "modify"), "modify")).toBe(false);

  const microsoft = oauthProviderConfig("microsoft");
  expect(scopeUpgradeNeeded(microsoft, scopesFor(microsoft, "read"), "modify")).toBe(true);
});

it("no tier ever asks for send, delete or full-mailbox scopes (guards a scope creep into the consent screen)", () => {
  const forbidden = [
    "gmail.send",
    "https://mail.google.com/",
    "Mail.Send",
    "mail-w",
    "https://outlook.office.com/IMAP.AccessAsUser.All",
  ];
  for (const id of ["google", "microsoft"] as const) {
    for (const tier of ["read", "modify"] as const) {
      for (const scope of scopesFor(oauthProviderConfig(id), tier)) {
        expect(forbidden).not.toContain(scope);
      }
    }
  }
});

it("a missing client id is a typed error naming the provider (guards a hard-coded client id or a crash)", () => {
  const missing = clientIdFrom(oauthProviderConfig("microsoft"), {});
  expect(missing.ok).toBe(false);
  if (!missing.ok) {
    expect(missing.error).toBeInstanceOf(MissingClientConfig);
    expect(missing.error.provider).toBe("microsoft");
  }
  const blank = clientIdFrom(oauthProviderConfig("google"), { POCHIMAIL_GOOGLE_CLIENT_ID: "  " });
  expect(blank.ok).toBe(false);

  const configured = clientIdFrom(oauthProviderConfig("google"), {
    POCHIMAIL_GOOGLE_CLIENT_ID: " fork-client-id ",
  });
  expect(configured).toEqual({ ok: true, value: "fork-client-id" });
});

it("both sign-in pages ask which account (guards a second account silently becoming the browser's signed-in one)", () => {
  for (const id of ["google", "microsoft"] as const) {
    const asked = oauthProviderConfig(id).authorizationParams.prompt?.split(" ");
    expect(asked).toContain("select_account");
  }
});
