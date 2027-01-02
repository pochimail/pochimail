import type { Clock } from "@pochimail/kernel/clock";
import { createHostAllowlist } from "@pochimail/net/egress/allowlist";
import { createHttpClient } from "@pochimail/net/egress/http-client";
import {
  createRateLimitedClient,
  type RateLimitedClient,
  systemSleep,
} from "@pochimail/net/egress/rate-limit";
import { platformFetch } from "@pochimail/net/oauth/http";
import type { OAuthProviderConfig } from "@pochimail/net/oauth/providers";
import { MAIL_HOSTS, PROVIDERS } from "@pochimail/providers/registry";
import type { ProviderNetworkOverrides } from "#providers/adapter-types.ts";

/** Each provider's sign-in settings and rate-limited client, on the registered hosts only. */
export const createProviderNetwork = (
  network: ProviderNetworkOverrides | undefined,
  clock: Clock,
) => {
  const oauthConfigs: Readonly<Record<string, OAuthProviderConfig>> = {
    ...Object.fromEntries(PROVIDERS.flatMap(({ id, oauth }) => (oauth ? [[id, oauth]] : []))),
    ...network?.oauthConfigs,
  };
  const inner = createHttpClient({
    allowlist: createHostAllowlist(MAIL_HOSTS),
    ...(network === undefined ? {} : { fetch: network.fetch }),
  });
  const clients = new Map<string, RateLimitedClient>(
    PROVIDERS.flatMap(({ id, quota: registered }) => {
      const quota = network?.quotas?.[id] ?? registered;
      return quota
        ? [
            [
              id,
              createRateLimitedClient({
                inner,
                quota,
                clock,
                random: Math.random,
                sleep: systemSleep,
              }),
            ] as const,
          ]
        : [];
    }),
  );
  return {
    oauthConfigOf: (provider: string): OAuthProviderConfig => {
      const config = oauthConfigs[provider];
      if (config === undefined) throw new Error("This provider has no browser sign-in");
      return config;
    },
    oauthFetch: network?.oauthFetch ?? platformFetch(MAIL_HOSTS),
    httpOf: (provider: string): RateLimitedClient => {
      const client = clients.get(provider);
      if (client === undefined) throw new Error("This provider is not reached over HTTP");
      return client;
    },
  };
};
