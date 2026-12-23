import type { CancelSignal } from "@pochimail/kernel/common";
import { AuthExpired, Cancelled, Offline, ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok, type Result } from "@pochimail/kernel/result";
import { type FetchLike, postForm } from "./http.ts";
import type {
  AccessToken,
  AccessTokenError,
  AccessTokenSource,
  RefreshTokenStore,
} from "./ports.ts";
import { clientCredentialsFrom, type OAuthProviderConfig } from "./providers.ts";
import { expiresAtFrom, parseTokenResponse, scopeList } from "./token-response.ts";

export const TOKEN_EXPIRY_SKEW_MS = 60_000;

export interface AccessTokenSourceOptions {
  readonly config: OAuthProviderConfig;
  readonly clientId: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly secretKey: string;
  readonly secrets: RefreshTokenStore;
  readonly fetch: FetchLike;
  readonly now?: () => Date;
  readonly grantedScopes?: readonly string[];
}

export const createAccessTokenSource = (options: AccessTokenSourceOptions): AccessTokenSource => {
  const { config, clientId, secretKey, secrets, fetch: fetchLike } = options;
  const now = options.now ?? (() => new Date());
  let cached: AccessToken | null = null;
  let scopes: readonly string[] = options.grantedScopes ?? [];

  const usable = (token: AccessToken): boolean =>
    Date.parse(token.expiresAt) - TOKEN_EXPIRY_SKEW_MS > now().getTime();

  let inFlight: Promise<Result<AccessToken, AccessTokenError>> | null = null;

  const refreshOnce = async (
    signal: CancelSignal,
  ): Promise<Result<AccessToken, AccessTokenError>> => {
    if (signal.aborted) return err(new Cancelled());
    const stored = await secrets.get(secretKey);
    if (!stored.ok) return stored;
    if (stored.value === null) {
      return err(new AuthExpired());
    }

    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await postForm(
        fetchLike,
        config.tokenUrl,
        {
          grant_type: "refresh_token",
          refresh_token: stored.value,
          ...clientCredentialsFrom(config, clientId, options.env),
        },
        signal,
      );
    } catch {
      return err(signal.aborted ? new Cancelled() : new Offline());
    }

    const tokens = parseTokenResponse(response.body);
    if (!response.ok || tokens === null || tokens.access_token === undefined) {
      if (
        !response.ok &&
        response.status >= 400 &&
        response.status < 500 &&
        response.status !== 429
      ) {
        return err(new AuthExpired());
      }
      return response.ok
        ? err(new ProviderFailed("Token refresh answered something else"))
        : err(new Offline());
    }

    scopes = scopeList(tokens, scopes);
    cached = {
      token: tokens.access_token,
      expiresAt: expiresAtFrom(tokens, now()),
      scopes,
    };
    if (tokens.refresh_token !== undefined && tokens.refresh_token !== stored.value) {
      const rotated = await secrets.set(secretKey, tokens.refresh_token);
      if (!rotated.ok) return rotated;
    }
    return ok(cached);
  };

  const refresh = (signal: CancelSignal): Promise<Result<AccessToken, AccessTokenError>> => {
    if (inFlight !== null) return inFlight;
    const run = refreshOnce(signal);
    inFlight = run;
    const settle = (): void => {
      if (inFlight === run) inFlight = null;
    };
    void run.then(settle, settle);
    return run;
  };

  return {
    token: (signal) =>
      Promise.resolve(cached !== null && usable(cached) ? ok(cached) : refresh(signal)),
    refresh,
  };
};
