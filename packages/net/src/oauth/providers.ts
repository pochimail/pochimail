import type { ProviderKind } from "@pochimail/kernel/provider-kind";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { MissingClientConfig } from "./errors.ts";

const OAUTH_PROVIDER_IDS = ["google", "microsoft"] as const;
export type OAuthProviderId = (typeof OAUTH_PROVIDER_IDS)[number];

export type ScopeTier = "read" | "modify";

export interface OAuthProviderConfig {
  readonly id: OAuthProviderId;
  readonly accountProvider: ProviderKind;
  readonly clientIdEnv: string;
  readonly clientSecretEnv?: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
  readonly revokeUrl: string | null;
  readonly authorizationParams: Readonly<Record<string, string>>;
  readonly scopes: Readonly<Record<ScopeTier, readonly string[]>>;
}

export const OAUTH_PROVIDER_CONFIGS: Readonly<Record<OAuthProviderId, OAuthProviderConfig>> = {
  google: {
    id: "google",
    accountProvider: "gmail",
    clientIdEnv: "POCHIMAIL_GOOGLE_CLIENT_ID",
    clientSecretEnv: "POCHIMAIL_GOOGLE_CLIENT_SECRET",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    // `select_account` makes the page ask which account, so a second one can be added.
    authorizationParams: { access_type: "offline", prompt: "consent select_account" },
    scopes: {
      read: ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly"],
      modify: ["openid", "email", "https://www.googleapis.com/auth/gmail.modify"],
    },
  },
  microsoft: {
    id: "microsoft",
    accountProvider: "graph",
    clientIdEnv: "POCHIMAIL_MICROSOFT_CLIENT_ID",
    authorizeUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    revokeUrl: null,
    authorizationParams: { response_mode: "query", prompt: "select_account" },
    scopes: {
      read: ["openid", "offline_access", "User.Read", "Mail.Read"],
      modify: ["openid", "offline_access", "User.Read", "Mail.ReadWrite"],
    },
  },
};

export const oauthProviderConfig = (id: OAuthProviderId): OAuthProviderConfig =>
  OAUTH_PROVIDER_CONFIGS[id];

export const scopesFor = (config: OAuthProviderConfig, tier: ScopeTier): readonly string[] =>
  config.scopes[tier];

export const clientIdFrom = (
  config: OAuthProviderConfig,
  env: Readonly<Record<string, string | undefined>>,
): Result<string, MissingClientConfig> => {
  const clientId = env[config.clientIdEnv]?.trim() ?? "";
  return clientId.length === 0 ? err(new MissingClientConfig(config.id)) : ok(clientId);
};

export const clientCredentialsFrom = (
  config: OAuthProviderConfig,
  clientId: string,
  env: Readonly<Record<string, string | undefined>>,
): Readonly<Record<string, string>> => {
  const secret =
    config.clientSecretEnv === undefined ? "" : (env[config.clientSecretEnv]?.trim() ?? "");
  return secret.length === 0
    ? { client_id: clientId }
    : { client_id: clientId, client_secret: secret };
};

export const scopeUpgradeNeeded = (
  config: OAuthProviderConfig,
  grantedScopes: readonly string[],
  tier: ScopeTier,
): boolean => scopesFor(config, tier).some((scope) => !grantedScopes.includes(scope));
