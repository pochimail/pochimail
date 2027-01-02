// Guards: a provider whose failure reaches the screens as a different reason than the others'.

import { createImapProvider } from "@pochimail/imap/provider";
import type { ErrorCode } from "@pochimail/kernel/errors";
import { unwrap } from "@pochimail/kernel/result";
import { afterEach, describe, expect, it } from "vitest";
import { makeIncomingMessage } from "./fixtures.ts";
import { createGmailHarness } from "./gmail/gmail-harness.ts";
import { createGraphHarness } from "./graph/graph-harness.ts";
import { connectImap, createImapHarness, live } from "./imap/imap-harness.ts";

type Failure = "reconnect" | "rate limited" | "offline" | "refused";
type Arrange = () => Promise<ErrorCode | undefined>;

const closers: (() => void)[] = [];
afterEach(() => {
  for (const close of closers.splice(0)) close();
});

const synced = async (provider: {
  sync: ReturnType<typeof createGmailHarness>["provider"]["sync"];
}) => {
  const batch = await provider.sync(null, live());
  return batch.ok ? undefined : batch.error.code;
};

const http =
  (make: () => ReturnType<typeof createGmailHarness> | ReturnType<typeof createGraphHarness>) =>
  (arrange: (h: ReturnType<typeof make>) => void): Arrange =>
  async () => {
    const h = make();
    arrange(h);
    return synced(h.provider);
  };
const gmail = http(createGmailHarness);
const graph = http(createGraphHarness);

const imap =
  (arrange: (server: Awaited<ReturnType<typeof createImapHarness>>["server"]) => void): Arrange =>
  async () => {
    const { server, deps } = await createImapHarness();
    closers.push(() => server.close());
    server.add(makeIncomingMessage(1));
    const provider = await connectImap(deps);
    arrange(server);
    return synced(provider);
  };

const table: Record<string, Record<Failure, Arrange>> = {
  gmail: {
    reconnect: gmail((h) => h.server.acceptOnly("none")),
    "rate limited": gmail((h) => h.server.failNext(429, { retryAfter: "30" })),
    offline: gmail((h) => h.unplug()),
    refused: gmail((h) => h.server.failNext(400)),
  },
  graph: {
    reconnect: graph((h) => h.server.acceptOnly("none")),
    "rate limited": graph((h) => h.server.failNext(429, { retryAfter: "30" })),
    offline: graph((h) => h.unplug()),
    refused: graph((h) => h.server.failNext(400)),
  },
  imap: {
    reconnect: async () => {
      const { server, deps } = await createImapHarness({ password: "wrong" });
      closers.push(() => server.close());
      const opened = await createImapProvider(deps, live());
      return opened.ok ? synced(opened.value) : opened.error.code;
    },
    "rate limited": imap((server) => server.failNext("EXAMINE", "throttle")),
    offline: imap((server) => server.close()),
    refused: imap((server) => server.failNext("EXAMINE", "refuse")),
  },
};

const REASONS: Record<Failure, ErrorCode> = {
  reconnect: "provider.auth_expired",
  "rate limited": "provider.rate_limited",
  offline: "provider.offline",
  refused: "provider.failed",
};

describe.each(Object.entries(table))("%s", (_name, failures) => {
  it.each(Object.entries(REASONS))("reports %s as %s", async (failure, code) => {
    expect(await failures[failure as Failure]()).toBe(code);
  });
});

describe("one message that cannot be read", () => {
  const unusable = { ...makeIncomingMessage(2), from: "" };

  it.each([
    ["gmail", createGmailHarness],
    ["graph", createGraphHarness],
  ] as const)("leaves the rest of the page on %s", async (_name, make) => {
    const h = make();
    h.deliver(makeIncomingMessage(1), unusable);
    expect(unwrap(await h.provider.sync(null, live())).messages).toHaveLength(1);
  });

  it("leaves the rest of the page on imap", async () => {
    const { server, deps } = await createImapHarness();
    closers.push(() => server.close());
    server.add(makeIncomingMessage(1));
    server.add(unusable);
    const batch = unwrap(await (await connectImap(deps)).sync(null, live()));
    expect(batch.messages).toHaveLength(1);
  });
});
