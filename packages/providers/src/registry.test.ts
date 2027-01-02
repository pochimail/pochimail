import { createHostAllowlist, egressPolicy } from "@pochimail/net/egress/allowlist";
import { scopesFor } from "@pochimail/net/oauth/providers";
import { expect, it } from "vitest";
import { declarationOf, gmail, graph, MAIL_HOSTS, OAUTH_CONFIGS, offered } from "./registry.ts";

// Guards: a registration silently widening, or cutting off, where the app may connect.
it("mail traffic reaches exactly the registered hosts, sign-in included", () => {
  expect(MAIL_HOSTS).toEqual([
    "gmail.googleapis.com",
    "oauth2.googleapis.com",
    "graph.microsoft.com",
    "login.microsoftonline.com",
  ]);
  const allowlist = createHostAllowlist(MAIL_HOSTS);
  for (const other of [egressPolicy.createForModelDownloads(), egressPolicy.createForUpdateCheck()])
    for (const host of other.hosts()) expect(allowlist.allows(`https://${host}/x`)).toBe(false);
  for (const { tokenUrl, revokeUrl } of OAUTH_CONFIGS)
    for (const url of [tokenUrl, revokeUrl])
      expect(url === null || allowlist.allows(url)).toBe(true);
});

// Guards: asking for write access on the read tier, or for sending and full-mailbox access on any.
it("sign-in asks only for reading and changing mail", () => {
  expect(scopesFor(gmail.oauth, "read")).toContain(
    "https://www.googleapis.com/auth/gmail.readonly",
  );
  expect(scopesFor(gmail.oauth, "read")).not.toContain(
    "https://www.googleapis.com/auth/gmail.modify",
  );
  expect(scopesFor(gmail.oauth, "modify")).toContain(
    "https://www.googleapis.com/auth/gmail.modify",
  );
  expect(scopesFor(graph.oauth, "read")).toContain("Mail.Read");
  expect(scopesFor(graph.oauth, "modify")).toContain("Mail.ReadWrite");
  const asked = OAUTH_CONFIGS.flatMap((config) => [
    ...scopesFor(config, "read"),
    ...scopesFor(config, "modify"),
  ]);
  for (const forbidden of [
    "gmail.send",
    "https://mail.google.com/",
    "Mail.Send",
    "mail-w",
    "https://outlook.office.com/IMAP.AccessAsUser.All",
  ])
    expect(asked).not.toContain(forbidden);
});

// Guards: a second account silently becoming the browser's signed-in one.
it("every sign-in page asks which account", () => {
  for (const config of OAUTH_CONFIGS)
    expect(config.authorizationParams.prompt?.split(" ")).toContain("select_account");
});

// Guards: an account of a provider nobody registered being served as another.
it("an unregistered provider has no declaration", () => {
  expect(() => declarationOf("aol")).toThrow("No registration");
});

// Guards: a service found only by a typed address turning up in the Connect list.
it("the Connect list offers five names, Outlook only in a build that can sign in to it", () => {
  expect(offered(() => true)).toEqual(["gmail", "graph", "yahoo", "icloud", "imap"]);
  expect(offered(() => false)).toEqual(["gmail", "yahoo", "icloud", "imap"]);
});
