import type { OAuthTokenSource } from "@pochimail/accounts/ports/oauth";
import { createGraphProvider, type GraphProvider } from "@pochimail/graph/provider";
import type { AccountId } from "@pochimail/kernel/ids";
import { ok } from "@pochimail/kernel/result";
import { createHostAllowlist } from "@pochimail/net/egress/allowlist";
import { createHttpClient } from "@pochimail/net/egress/http-client";
import { createRateLimitedClient } from "@pochimail/net/egress/rate-limit";
import { createFakeClock } from "../fake-clock.ts";
import { createFakeQuota, GRAPH_LIMITS } from "../fake-quota.ts";
import { ACCOUNT_1, WS_A } from "../fixtures.ts";
import { passOn, quotaOf } from "../harness-quota.ts";
import { SAMPLE_HOSTS } from "../net/provider-samples.ts";
import { createFakeGraphServer, type FakeGraphMessage } from "./fake-graph-server.ts";

const fixedTokens = (): OAuthTokenSource => {
  const at = { token: "access-1", expiresAt: "2099-01-01T00:00:00.000Z", scopes: [] as string[] };
  return {
    token: async () => ok(at),
    refresh: async () => ok({ ...at, token: "access-2" }),
  };
};

export function createGraphHarness(
  options: {
    pageSize?: number;
    folderPageSize?: number;
    attachmentPageSize?: number;
    refuseDatedSearch?: boolean;
    refuseFlagFilter?: boolean;
    refuseSizes?: boolean;
    tokens?: OAuthTokenSource;
    onSkipped?: (count: number) => void;
    accountId?: AccountId;
  } = {},
) {
  const {
    pageSize,
    folderPageSize,
    attachmentPageSize,
    refuseDatedSearch,
    refuseFlagFilter,
    refuseSizes,
    tokens = fixedTokens(),
    onSkipped,
    accountId = ACCOUNT_1,
  } = options;
  const server = createFakeGraphServer({
    ...(folderPageSize === undefined ? {} : { folderPageSize }),
    ...(attachmentPageSize === undefined ? {} : { attachmentPageSize }),
    ...(refuseDatedSearch === undefined ? {} : { refuseDatedSearch }),
    ...(refuseFlagFilter === undefined ? {} : { refuseFlagFilter }),
    ...(refuseSizes === undefined ? {} : { refuseSizes }),
  });
  const clock = createFakeClock();
  const quota = createFakeQuota(server.fetch, GRAPH_LIMITS, clock);
  let unplugged = false;
  const http = createRateLimitedClient({
    quota: quotaOf("graph"),
    inner: createHttpClient({
      allowlist: createHostAllowlist(SAMPLE_HOSTS),
      fetch: async (url, init) => {
        if (unplugged) throw new Error("no network");
        return quota.fetch(url, init);
      },
    }),
    clock,
    random: () => 0,
    sleep: passOn(clock),
  });
  const unsubscribed: string[] = [];
  const waits: number[] = [];
  const provider: GraphProvider = createGraphProvider({
    workspaceId: WS_A,
    accountId,
    http,
    tokens,
    sleep: async (ms) => {
      waits.push(ms);
      return true;
    },
    unsubscribe: async (headers) => {
      unsubscribed.push(headers.listUnsubscribe);
      return ok(undefined);
    },
    sync: {
      ...(pageSize === undefined ? {} : { pageSize }),
      ...(onSkipped === undefined ? {} : { onSkipped }),
    },
  });
  return {
    server,
    provider,
    clock,
    quota,
    unplug: () => {
      unplugged = true;
    },
    plugIn: () => {
      unplugged = false;
    },
    unsubscribed,
    waits,
    deliver: (...messages: FakeGraphMessage[]) => {
      for (const m of messages) server.add(m);
    },
  };
}
