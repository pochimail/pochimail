import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import type {
  AuthExpired,
  Cancelled,
  Offline,
  ProviderError,
  StorageError,
} from "@pochimail/kernel/errors";
import type { ProviderKind } from "@pochimail/kernel/provider-kind";

export interface AccessToken {
  readonly token: string;
  readonly expiresAt: string;
  readonly scopes: readonly string[];
}

export type OAuthTokenError = AuthExpired | Offline | ProviderError | StorageError;

export interface OAuthTokenSource {
  token(signal: CancelSignal): AsyncResult<AccessToken, OAuthTokenError>;
  refresh(signal: CancelSignal): AsyncResult<AccessToken, OAuthTokenError>;
}

export interface TokenRevoker {
  revoke(
    provider: ProviderKind,
    token: string,
    signal: CancelSignal,
  ): AsyncResult<void, ProviderError | StorageError | Cancelled>;
}
