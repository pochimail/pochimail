import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import { createGmailProvider, type GmailProvider } from "@pochimail/gmail/provider";
import type { GmailSyncOptions } from "@pochimail/gmail/sync";
import { ok } from "@pochimail/kernel/result";
import type { IncomingMessage } from "@pochimail/mailbox/model/message";
import { createHostAllowlist } from "@pochimail/net/egress/allowlist";
import { createHttpClient } from "@pochimail/net/egress/http-client";
import type { OneClickHeaders } from "@pochimail/net/egress/one-click-unsubscribe";
import { createRateLimitedClient } from "@pochimail/net/egress/rate-limit";
import type { MailProvider } from "@pochimail/workflows/ports/mail-provider";
import { createFakeClock } from "../fake-clock.ts";
import { createFakeGmailServer, type FakeGmailServer } from "../fake-gmail-server.ts";
import { ACCOUNT_1, WS_A } from "../fixtures.ts";
import { SAMPLE_HOSTS } from "../net/provider-samples.ts";

export interface GmailHarness {
  readonly server: FakeGmailServer;
  readonly provider: GmailProvider;
  readonly clock: ReturnType<typeof createFakeClock>;
  readonly unsubscribed: OneClickHeaders[];
  unplug(): void;
  plugIn(): void;
  deliver(...messages: IncomingMessage[]): void;
}

const tokens = (): OAuthTokenSource => {
  const at = { token: "access-1", expiresAt: "2099-01-01T00:00:00.000Z", scopes: [] as string[] };
  return {
    token: async () => ok(at),
    refresh: async () => ok({ ...at, token: "access-2" }),
  };
};

export function createGmailHarness(
  options: GmailSyncOptions = {},
  accountId = ACCOUNT_1,
): GmailHarness {
  const server = createFakeGmailServer();
  const clock = createFakeClock();
  let unplugged = false;
  const http = createRateLimitedClient({
    quota: { capacity: 6_000, refillPerMinute: 6_000 },
    inner: createHttpClient({
      allowlist: createHostAllowlist(SAMPLE_HOSTS),
      fetch: async (url, init) => {
        if (unplugged) throw new Error("no network");
        return server.fetch(url, init);
      },
    }),
    clock,
    random: () => 0,
    // A wait for quota passes on the fake clock, or a large read would run out of it.
    sleep: async (ms) => {
      clock.advance(ms);
      return true;
    },
  });
  const unsubscribed: OneClickHeaders[] = [];
  const provider = createGmailProvider({
    unsubscribe: async (headers) => {
      unsubscribed.push(headers);
      return ok(undefined);
    },
    workspaceId: WS_A,
    accountId,
    address: "owner@example.test",
    http,
    tokens: tokens(),
    sync: options,
  });
  return {
    server,
    provider,
    clock,
    unplug: () => {
      unplugged = true;
    },
    plugIn: () => {
      unplugged = false;
    },
    unsubscribed,
    deliver: (...messages) => {
      for (const m of messages) server.add(m);
    },
  };
}

export function withOwners(
  provider: GmailProvider,
  owners: Map<string, Pick<IncomingMessage, "workspaceId" | "accountId">>,
): MailProvider {
  return {
    ...provider,
    sync: async (cursor, signal) => {
      const batch = await provider.sync(cursor, signal);
      if (!batch.ok) return batch;
      return ok({
        ...batch.value,
        messages: batch.value.messages.map((m) => ({ ...m, ...owners.get(m.id) })),
      });
    },
  };
}
