import { createGmailProvider } from "@pochimail/gmail/provider";
import type { ProviderAdapter } from "#providers/adapter-types.ts";
import { gmail } from "#providers/gmail/declaration.ts";
import type { OAuthWiring } from "#providers/oauth-wiring.ts";

export const createGmailAdapter = (oauth: OAuthWiring): ProviderAdapter => ({
  of: (account) => createGmailProvider({ ...oauth.adapterDeps(account), address: account.address }),
  forget: () => undefined,
  signIn: oauth.signInOf(gmail.id),
});
