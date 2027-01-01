import { err, ok, type Result } from "@pochimail/kernel/result";
import { MissingClientConfig } from "./errors.ts";

export type ScopeTier = "read" | "modify";

export interface OAuthProviderConfig {
  readonly id: string;
  readonly accountProvider: string;
  readonly clientIdEnv: string;
  readonly clientSecretEnv?: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
  readonly revokeUrl: string | null;
  readonly authorizationParams: Readonly<Record<string, string>>;
  readonly scopes: Readonly<Record<ScopeTier, readonly string[]>>;
  /** The scope no mail can be read without, where consent lets a person leave it out. */
  readonly mailScope?: string;
}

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

/** True when the person signed in and left the mail permission out. No scopes recorded says nothing. */
export const lacksMailAccess = (
  config: OAuthProviderConfig,
  grantedScopes: readonly string[],
): boolean =>
  config.mailScope !== undefined &&
  grantedScopes.length > 0 &&
  !grantedScopes.includes(config.mailScope);
