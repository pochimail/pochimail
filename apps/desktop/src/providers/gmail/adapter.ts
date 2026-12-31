import { createGmailProvider } from "@pochimail/gmail/provider";
import type { ProviderAdapter } from "#providers/adapter-types.ts";
import type { OAuthWiring } from "#providers/oauth-wiring.ts";

export const createGmailAdapter = (oauth: OAuthWiring): ProviderAdapter => ({
  of: (account) => createGmailProvider(oauth.adapterDeps(account)),
  forget: () => undefined,
});
