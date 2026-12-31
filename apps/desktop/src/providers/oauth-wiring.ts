import type { Account } from "@pochimail/accounts/model/account";
import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import { accountSecretKey } from "@pochimail/accounts/use-cases/connect-account";
import type { OneClickSender } from "@pochimail/net/egress/one-click-unsubscribe";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import { clientIdFrom } from "@pochimail/net/oauth/providers";
import { createAccessTokenSource } from "@pochimail/net/oauth/tokens";
import type { OAuthAdapterDeps } from "#providers/adapter-types.ts";
import {
  type AddressReader,
  type BrowserSignInDeps,
  createBrowserSignIn,
} from "#providers/browser-sign-in.ts";
import { perAccount } from "#providers/per-account.ts";

export interface OAuthWiringDeps extends BrowserSignInDeps {
  readonly secrets: SecretStore;
  readonly httpOf: (provider: string) => RateLimitedClient;
  readonly unsubscribe: OneClickSender;
  readonly onSkipped: (count: number) => void;
}

/** Sign-in, access tokens and adapter dependencies for the accounts that sign in with a browser. */
export const createOAuthWiring = (deps: OAuthWiringDeps) => {
  const tokens = perAccount((account) => {
    const config = deps.configOf(account.provider);
    const clientId = clientIdFrom(config, deps.env);
    if (!clientId.ok) throw clientId.error;
    return createAccessTokenSource({
      config,
      clientId: clientId.value,
      env: deps.env,
      secretKey: accountSecretKey(account),
      secrets: deps.secrets,
      fetch: deps.fetch,
      grantedScopes: account.grantedScopes,
    });
  });
  return {
    adapterDeps: (account: Account): OAuthAdapterDeps => ({
      workspaceId: account.workspaceId,
      accountId: account.id,
      http: deps.httpOf(account.provider),
      tokens: tokens.of(account),
      unsubscribe: deps.unsubscribe,
      sync: { onSkipped: deps.onSkipped },
    }),
    forget: tokens.forget,
    signInOf: (provider: string, addressOf?: AddressReader) =>
      createBrowserSignIn(deps, provider, addressOf),
  };
};

export type OAuthWiring = ReturnType<typeof createOAuthWiring>;
