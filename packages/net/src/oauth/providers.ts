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

const names = (granted: string, scope: string): boolean => {
  const [given, wanted] = [granted.toLowerCase(), scope.toLowerCase()];
  return given === wanted || given.endsWith(`/${wanted}`) || given.endsWith(`%2f${wanted}`);
};

export const lacksMailAccess = (
  config: OAuthProviderConfig,
  grantedScopes: readonly string[],
): boolean => {
  const { mailScope } = config;
  if (mailScope === undefined || grantedScopes.length === 0) return false;
  return !grantedScopes.some((granted) => names(granted, mailScope));
};
