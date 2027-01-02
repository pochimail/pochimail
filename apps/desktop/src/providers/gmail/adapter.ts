import { createGmailProvider } from "@pochimail/gmail/provider";
import { gmail } from "@pochimail/providers/registry";
import type { ProviderAdapter } from "#providers/adapter-types.ts";
import type { OAuthWiring } from "#providers/oauth-wiring.ts";

export const createGmailAdapter = (oauth: OAuthWiring): ProviderAdapter => ({
  of: (account) => createGmailProvider({ ...oauth.adapterDeps(account), address: account.address }),
  forget: () => undefined,
  signIn: oauth.signInOf(gmail.id),
});
