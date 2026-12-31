import { createGraphProvider } from "@pochimail/graph/provider";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import type { ProviderAdapter } from "#providers/adapter-types.ts";
import { fetchOutlookAddress } from "#providers/graph/address.ts";
import { graph } from "#providers/graph/declaration.ts";
import type { OAuthWiring } from "#providers/oauth-wiring.ts";
import { perAccount } from "#providers/per-account.ts";

export const createGraphAdapter = (
  oauth: OAuthWiring,
  http: RateLimitedClient,
): ProviderAdapter => {
  // Kept per account: it remembers where the mail it moved came from.
  const providers = perAccount((account) => createGraphProvider(oauth.adapterDeps(account)));
  return {
    of: providers.of,
    forget: providers.forget,
    signIn: oauth.signInOf(graph.id, (grant, signal) => fetchOutlookAddress(http, grant, signal)),
    webLink: (account, messageId, signal) => providers.of(account).fetchWebLink(messageId, signal),
  };
};
