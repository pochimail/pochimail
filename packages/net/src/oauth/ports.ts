import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type {
  AuthExpired,
  Cancelled,
  Offline,
  ProviderError,
  StorageError,
} from "@pochimail/kernel/errors";
import type { ProviderKind } from "@pochimail/kernel/provider-kind";

export interface RefreshTokenStore {
  get(key: string): AsyncResult<string | null, StorageError>;
  set(key: string, value: string): AsyncResult<void, StorageError>;
}

export interface AccessToken {
  readonly token: string;
  readonly expiresAt: string;
  readonly scopes: readonly string[];
}

export type AccessTokenError = AuthExpired | Offline | ProviderError | StorageError;

export interface AccessTokenSource {
  token(signal: CancelSignal): AsyncResult<AccessToken, AccessTokenError>;
  refresh(signal: CancelSignal): AsyncResult<AccessToken, AccessTokenError>;
}

export interface CredentialRevoker {
  revoke(
    provider: ProviderKind,
    token: string,
    signal: CancelSignal,
  ): AsyncResult<void, ProviderError | StorageError | Cancelled>;
}
