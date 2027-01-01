import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, Offline, ProviderFailed } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { type FetchLike, postForm } from "./http.ts";
import type { CredentialRevoker } from "./ports.ts";
import type { OAuthProviderConfig } from "./providers.ts";

interface OAuthRevokerOptions {
  readonly fetch: FetchLike;
  /** An account provider's sign-in, if it has one. */
  readonly configOf: (provider: string) => OAuthProviderConfig | undefined;
}

export const createOAuthRevoker = (options: OAuthRevokerOptions): CredentialRevoker => ({
  revoke: async (
    provider: string,
    token: string,
    signal: CancelSignal,
  ): AsyncResult<void, Offline | ProviderFailed | Cancelled> => {
    const config = options.configOf(provider);
    if (config === undefined || config.revokeUrl === null) return ok(undefined);
    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await postForm(options.fetch, config.revokeUrl, { token }, signal);
    } catch {
      return err(signal.aborted ? new Cancelled() : new Offline());
    }
    if (response.ok || [400, 401, 404].includes(response.status)) return ok(undefined);
    return response.status >= 500 ? err(new Offline()) : err(new ProviderFailed("Revoke failed"));
  },
});
