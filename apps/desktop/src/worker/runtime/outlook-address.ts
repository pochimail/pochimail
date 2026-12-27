import { createGraphProvider } from "@pochimail/graph/provider";
import type { CancelSignal } from "@pochimail/kernel/common";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import type { RateLimitedClient } from "@pochimail/net/egress/rate-limit";
import type { SignInGrant } from "@pochimail/net/oauth/sign-in";

/** Microsoft's sign-in answer carries no address, so it is read with the token just granted. */
export const fetchOutlookAddress = (
  http: RateLimitedClient,
  grant: SignInGrant,
  signal: CancelSignal,
) => {
  const { accessToken: token, expiresAt, scopes } = grant;
  const current = async () => ok({ token, expiresAt, scopes: [...scopes] });
  // No account exists yet: the ids only satisfy the provider's shape.
  return createGraphProvider({
    workspaceId: unwrap(WorkspaceId(`wsp_${crypto.randomUUID()}`)),
    accountId: unwrap(AccountId(`acc_${crypto.randomUUID()}`)),
    http,
    tokens: { token: current, refresh: current },
  }).fetchAddress(signal);
};
