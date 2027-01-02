import type { MailSignIn, SignInRefusal } from "@pochimail/accounts/ports/mail-sign-in";
import type { MailProviderError } from "@pochimail/actions/ports/mail-commands";
import type { AsyncResult, CancelSignal } from "@pochimail/kernel/common";
import { Offline, ProviderFailed, RateLimited } from "@pochimail/kernel/errors";
import { err, ok } from "@pochimail/kernel/result";
import { InvalidCallback, MissingClientConfig, SignInCancelled } from "@pochimail/net/oauth/errors";
import type { FetchLike } from "@pochimail/net/oauth/http";
import { lacksMailAccess, type OAuthProviderConfig } from "@pochimail/net/oauth/providers";
import { createOAuthRevoker } from "@pochimail/net/oauth/revoke";
import { OAuthSignIn, type SignInError, type SignInGrant } from "@pochimail/net/oauth/sign-in";

export interface BrowserSignInDeps {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly openBrowser: (url: string) => Promise<void>;
  readonly fetch: FetchLike;
  readonly configOf: (provider: string) => OAuthProviderConfig;
}

/** Reads the mailbox's address after a sign-in whose answer carries none. */
export type AddressReader = (
  grant: SignInGrant,
  signal: CancelSignal,
) => AsyncResult<string, MailProviderError>;

const refusalOf = (error: SignInError | MailProviderError): SignInRefusal => {
  if (error instanceof SignInCancelled) return { reason: "cancelled" };
  if (error instanceof MissingClientConfig) return { reason: "not-configured" };
  if (error instanceof InvalidCallback)
    return {
      reason: error.reason === "admin-approval" ? "admin-approval" : "provider-failed",
      providerCode: error.providerCode,
    };
  const failedThere =
    error instanceof ProviderFailed || error instanceof RateLimited || error instanceof Offline;
  return { reason: failedThere ? "provider-failed" : "unknown" };
};

export const createBrowserSignIn = (
  deps: BrowserSignInDeps,
  provider: string,
  addressOf?: AddressReader,
): MailSignIn => {
  const flow = new OAuthSignIn(deps);
  const revoker = createOAuthRevoker({ fetch: deps.fetch, configOf: deps.configOf });
  const revoke: MailSignIn["revoke"] = (token, signal) => revoker.revoke(provider, token, signal);
  return {
    revoke,
    signIn: async (request, signal) => {
      if (request.kind !== "browser") return err({ reason: "unknown" });
      const config = deps.configOf(provider);
      const grant = await flow.execute({ tier: "modify", config }, signal);
      if (!grant.ok) return err(refusalOf(grant.error));
      const discard = async (reason: SignInRefusal["reason"]) => {
        await revoke(grant.value.refreshToken, new AbortController().signal);
        return err({ reason });
      };
      if (lacksMailAccess(config, grant.value.scopes)) return discard("mail-access");
      const read = await addressOf?.(grant.value, signal);
      if (read?.ok === false) return err(refusalOf(read.error));
      const address = read?.value ?? grant.value.address;
      if (address === undefined) return discard("no-address");
      const { refreshToken: credentials, scopes: grantedScopes } = grant.value;
      return ok({ address, credentials, grantedScopes });
    },
  };
};
