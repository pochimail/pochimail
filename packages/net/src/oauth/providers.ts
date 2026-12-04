import type { ProviderKind } from "@pochimail/kernel/provider-kind";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { MissingClientConfig } from "./errors.ts";

/**
 * The two OAuth providers of v1 (ADR 0007). Send scopes stay out until M5/P2.
 */
export const OAUTH_PROVIDER_IDS = ["google", "microsoft"] as const;
export type OAuthProviderId = (typeof OAUTH_PROVIDER_IDS)[number];

/** How much of the mailbox a consent asks for: `read` only reads mail, `modify` also changes it. */
export type ScopeTier = "read" | "modify";

export interface OAuthProviderConfig {
  readonly id: OAuthProviderId;
  /** What the account row calls this provider (`gmail` / `graph`). */
  readonly accountProvider: ProviderKind;
  /** Build-time config key; official builds inject the id, forks register their own (ADR 0007). */
  readonly clientIdEnv: string;
  /** Build-time config key of the client secret, for providers whose installed-app token call requires one. */
  readonly clientSecretEnv?: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
  /** `null`: the provider documents no user-token revocation endpoint; removal deletes locally only. */
  readonly revokeUrl: string | null;
  /** Fixed authorization-request parameters (offline access, consent prompt, response mode). */
  readonly authorizationParams: Readonly<Record<string, string>>;
  readonly scopes: Readonly<Record<ScopeTier, readonly string[]>>;
}

/**
 * Endpoints come from ADR 0007 and docs/security/network.md (H2, H3, H5). `accounts.google.com` is
 * loaded by the system browser, never by the app; only the token and revocation hosts are called here.
 */
export const OAUTH_PROVIDER_CONFIGS: Readonly<Record<OAuthProviderId, OAuthProviderConfig>> = {
  google: {
    id: "google",
    accountProvider: "gmail",
    clientIdEnv: "POCHIMAIL_GOOGLE_CLIENT_ID",
    clientSecretEnv: "POCHIMAIL_GOOGLE_CLIENT_SECRET",
    authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    revokeUrl: "https://oauth2.googleapis.com/revoke",
    // Google sends a refresh token only with offline access, and only re-sends it on a consent prompt.
    authorizationParams: { access_type: "offline", prompt: "consent" },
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
    // Microsoft identity platform v2.0 has no public per-app token revocation endpoint (network.md H5).
    revokeUrl: null,
    authorizationParams: { response_mode: "query" },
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

/** The client id from build-time config, or a typed error the UI can explain (never a hard-coded id). */
export const clientIdFrom = (
  config: OAuthProviderConfig,
  env: Readonly<Record<string, string | undefined>>,
): Result<string, MissingClientConfig> => {
  const clientId = env[config.clientIdEnv]?.trim() ?? "";
  return clientId.length === 0 ? err(new MissingClientConfig(config.id)) : ok(clientId);
};

/**
 * The token-call fields that identify the app: the client id, plus the client secret when the provider
 * needs one and the build has it. Read only here, for the token call; never logged or returned.
 */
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

/**
 * Whether the tier needs a new consent: the account was granted fewer scopes than the tier asks, as when
 * `read` was granted and `modify` is wanted (ADR 0007: re-prompt for the extra scope instead of failing later).
 */
export const scopeUpgradeNeeded = (
  config: OAuthProviderConfig,
  grantedScopes: readonly string[],
  tier: ScopeTier,
): boolean => scopesFor(config, tier).some((scope) => !grantedScopes.includes(scope));
