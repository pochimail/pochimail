import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Cancelled, Offline, ProviderFailed } from "@pochimail/kernel/errors";
import type { ProviderKind } from "@pochimail/kernel/provider-kind";
import { err, ok } from "@pochimail/kernel/result";
import { type FetchLike, postForm } from "./http.ts";
import type { CredentialRevoker } from "./ports.ts";
import { OAUTH_PROVIDER_CONFIGS, type OAuthProviderConfig } from "./providers.ts";

const OAUTH_PROVIDER_OF: Readonly<Record<ProviderKind, "google" | "microsoft" | null>> = {
  gmail: "google",
  graph: "microsoft",
  imap: null,
};

interface OAuthRevokerOptions {
  readonly fetch: FetchLike;
  readonly configs?: Partial<Readonly<Record<"google" | "microsoft", OAuthProviderConfig>>>;
}

export const createOAuthRevoker = (options: OAuthRevokerOptions): CredentialRevoker => ({
  revoke: async (
    provider: ProviderKind,
    token: string,
    signal: CancelSignal,
  ): AsyncResult<void, Offline | ProviderFailed | Cancelled> => {
    const id = OAUTH_PROVIDER_OF[provider];
    if (id === null) return ok(undefined);
    const config = options.configs?.[id] ?? OAUTH_PROVIDER_CONFIGS[id];
    if (config.revokeUrl === null) return ok(undefined);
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
