import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import type { SecretStore } from "@pochimail/accounts/ports/secret-store";
import { type Check, check, registerContract } from "@pochimail/kernel/testing/contract";
import { afterAll, expect } from "vitest";
import type { FakeClock } from "./fake-clock.ts";
import type { FakeOAuthServer } from "./fake-oauth-server.ts";

export interface OAuthTokenSourceHarness {
  readonly source: OAuthTokenSource;
  readonly server: FakeOAuthServer;
  readonly secrets: SecretStore;
  readonly clock: FakeClock;
  readonly secretKey: string;
  readonly refreshToken: string;
}

const live = () => new AbortController().signal;

export const oauthTokenSourceChecks: readonly Check<OAuthTokenSourceHarness>[] = [
  check(
    "a refresh the provider rejects surfaces AuthExpired, not a retryable error (guards a silent retry loop on a dead token)",
    async (h) => {
      expect((await h.source.token(live())).ok).toBe(true);
      h.server.revokeRefreshToken(h.refreshToken);
      h.clock.advance(2 * 60 * 60 * 1000);
      const refreshed = await h.source.refresh(live());
      expect(refreshed.ok).toBe(false);
      if (!refreshed.ok) expect(refreshed.error.name).toBe("AuthExpired");
    },
  ),
  check(
    "an unexpired access token is reused instead of fetched again per call (guards a token request on every API call)",
    async (h) => {
      expect((await h.source.token(live())).ok).toBe(true);
      const before = h.server.refreshRequests();
      expect((await h.source.token(live())).ok).toBe(true);
      expect(h.server.refreshRequests()).toBe(before);
    },
  ),
  check(
    "an expired access token is refreshed exactly once with a new value (guards requests carrying a dead bearer token)",
    async (h) => {
      const first = await h.source.token(live());
      expect(first.ok).toBe(true);
      const before = h.server.refreshRequests();
      h.clock.advance(2 * 60 * 60 * 1000);
      const second = await h.source.token(live());
      expect(second.ok).toBe(true);
      expect(h.server.refreshRequests()).toBe(before + 1);
      if (first.ok && second.ok) expect(second.value.token).not.toBe(first.value.token);
    },
  ),
  check(
    "a missing stored refresh token fails AuthExpired without calling the provider (guards refreshing with an empty credential)",
    async (h) => {
      expect((await h.secrets.remove(h.secretKey)).ok).toBe(true);
      const before = h.server.requests().length;
      const refreshed = await h.source.refresh(live());
      expect(refreshed.ok).toBe(false);
      if (!refreshed.ok) expect(refreshed.error.name).toBe("AuthExpired");
      expect(h.server.requests().length).toBe(before);
    },
  ),
];

export const runOAuthTokenSourceContract = (
  make: () => OAuthTokenSourceHarness | Promise<OAuthTokenSourceHarness>,
): void => {
  const servers: FakeOAuthServer[] = [];
  registerContract("OAuthTokenSource contract", oauthTokenSourceChecks, async () => {
    const harness = await make();
    servers.push(harness.server);
    return harness;
  });
  afterAll(async () => {
    for (const server of servers) await server.close();
  });
};
