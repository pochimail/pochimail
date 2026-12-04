import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type {
  AuthExpired,
  Cancelled,
  Offline,
  ProviderError,
  StorageError,
} from "@pochimail/kernel/errors";
import type { ProviderKind } from "@pochimail/kernel/provider-kind";

/** Where an account's refresh token lives. The caller implements it over the keychain; net never names a vault. */
export interface RefreshTokenStore {
  /** `null` when the secret does not exist. */
  get(key: string): AsyncResult<string | null, StorageError>;
  set(key: string, value: string): AsyncResult<void, StorageError>;
}

/** A short-lived bearer token, in memory only: never written to a row, the secret store or a log (ADR 0007). */
export interface AccessToken {
  readonly token: string;
  readonly expiresAt: string;
  /** What the provider says was granted. */
  readonly scopes: readonly string[];
}

/** `AuthExpired` is the only failure that means "ask the user to sign in again". */
export type AccessTokenError = AuthExpired | Offline | ProviderError | StorageError;

/** One account's access tokens, refreshed when they near expiry; the caller hands it to whoever calls the provider. */
export interface AccessTokenSource {
  /** Cached token, refreshed automatically when it is at or near expiry. */
  token(signal: CancelSignal): AsyncResult<AccessToken, AccessTokenError>;
  /** Forgets the cache and refreshes now; call after the provider answered 401. */
  refresh(signal: CancelSignal): AsyncResult<AccessToken, AccessTokenError>;
}

/** Revokes a credential at the provider; `ok` when the provider has nothing to revoke. */
export interface CredentialRevoker {
  revoke(
    provider: ProviderKind,
    token: string,
    signal: CancelSignal,
  ): AsyncResult<void, ProviderError | StorageError | Cancelled>;
}
