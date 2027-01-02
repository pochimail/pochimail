import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { openStorage } from "@pochimail/db/open-storage";
import { createLogger } from "@pochimail/logger/logger";
import type { FetchInit } from "@pochimail/net/egress/http-client";
import { gmail } from "@pochimail/providers/registry";
import { createFakeClock } from "@pochimail/testing/fake-clock";
import {
  createFakeGmailServer,
  type FakeGmailMessage,
  type FakeGmailServer,
} from "@pochimail/testing/fake-gmail-server";
import { startFakeOAuthServer } from "@pochimail/testing/fake-oauth-server";
import { createFakePowerMonitor } from "@pochimail/testing/fake-power-monitor";
import { createFakeTimer } from "@pochimail/testing/fake-timer";
import { createFakeWindowActivity } from "@pochimail/testing/fake-window-activity";
import { loopbackFetch } from "@pochimail/testing/loopback-fetch";
import { expect, vi } from "vitest";
import { createRpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { TEST_QUOTAS } from "#test-support/test-quotas.ts";
import { createAccountsRuntime } from "#worker/runtime/accounts-runtime.ts";

export const mail = (
  n: number,
  mailbox = "a",
  over: Partial<FakeGmailMessage> = {},
): FakeGmailMessage => ({
  id: `${mailbox}-m${n}`,
  threadId: `${mailbox}-t${n}`,
  receivedAt: new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString(),
  from: "sender@example.test",
  to: ["person@example.test"],
  subject: `Subject ${n}`,
  snippet: `Snippet ${n}`,
  hasListUnsubscribe: false,
  opened: false,
  ...over,
});

export async function createSyncKit(accounts = 1) {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-poll-"));
  const databasePath = join(dir, "pochimail.db");
  const key = randomBytes(32);
  const oauth = await startFakeOAuthServer({ address: "unused@example.test" });
  const secrets = Object.assign(createInMemorySecretStore(), {
    protection: async () => ({ level: "os-keychain" as const, backend: "test" }),
  });
  const gmails: FakeGmailServer[] = Array.from({ length: accounts }, () => createFakeGmailServer());
  const clock = createFakeClock(new Date("2026-11-26T09:00:00.000Z"));
  const timer = createFakeTimer();
  const power = createFakePowerMonitor();
  const activity = createFakeWindowActivity("focused");
  const online = { value: true };
  const classifier = createFakeClassifier();
  let held: Promise<void> | null = null;
  let parked = 0;

  const bound = new Map<string, FakeGmailServer>();
  let connecting = 0;
  const gmailFetch = async (url: string, init: FetchInit) => {
    if (!online.value) throw new TypeError("offline");
    if (held !== null) {
      parked += 1;
      await held;
    }
    const auth = init.headers?.authorization ?? init.headers?.Authorization ?? "";
    let server = bound.get(auth);
    if (server === undefined) {
      server = gmails[connecting] ?? gmails[0];
      if (server === undefined) throw new Error("no fake Gmail");
      bound.set(auth, server);
    }
    return server.fetch(url, init);
  };
  let address = "person@example.test";
  const oauthFetch: typeof loopbackFetch = async (url, init) => {
    const reply = await loopbackFetch(url, init);
    if (!reply.ok || !reply.body.includes("id_token")) return reply;
    const parsed = JSON.parse(reply.body) as { id_token: string };
    parsed.id_token = `e30.${Buffer.from(JSON.stringify({ email: address })).toString("base64url")}.sig`;
    return { ...reply, body: JSON.stringify(parsed) };
  };

  const open = () => {
    const runtime = createAccountsRuntime(
      {
        databasePath,
        appVersion: "1.2.0",
        databaseKey: Buffer.from(key),
        chooseFolder: async () => null,
        secrets,
        emailApps: { hasMailApp: async () => false, open: async () => false },
        openBrowser: async (url) => {
          const consent = await fetch(url, { redirect: "manual" });
          const location = consent.headers.get("location");
          if (location !== null) void fetch(location).catch(() => undefined);
        },
      },
      {
        env: { POCHIMAIL_GOOGLE_CLIENT_ID: "test-client" },
        timer,
        clock,
        power,
        activity,
        logger: createLogger({ sink: { write: () => undefined } }),
        classifier,
        network: {
          quotas: TEST_QUOTAS,
          oauthConfigs: {
            [gmail.id]: {
              ...gmail.oauth,
              authorizeUrl: oauth.authorizeUrl,
              tokenUrl: oauth.tokenUrl,
              revokeUrl: oauth.revokeUrl,
            },
          },
          oauthFetch,
          fetch: gmailFetch,
        },
      },
    );
    if (runtime === undefined) throw new Error("the runtime did not open");
    return runtime;
  };

  let runtime = open();
  const events: EventOf<"app.events">[] = [];
  const listen = () => {
    runtime.handlers.subscriptions["app.events"]?.(undefined, (event) => events.push(event));
  };
  listen();

  const call = async <K extends string>(name: K, input?: unknown) => {
    const procedure = (runtime.handlers.procedures as Record<string, (i: unknown) => unknown>)[
      name
    ];
    if (procedure === undefined) throw new Error(`no procedure ${name}`);
    return procedure(input);
  };

  return {
    gmails,
    classifier,
    events,
    power,
    activity,
    online,
    async connect(next: string, options: { waitForScan?: boolean } = {}): Promise<string> {
      address = next;
      connecting = Math.min(bound.size, gmails.length - 1);
      const outcome = (await call("accounts.connect", { provider: "gmail" })) as {
        status: string;
        accountId: string;
      };
      if (outcome.status !== "connected" && outcome.status !== "already-connected")
        throw new Error(`connect ${outcome.status}`);
      await call("scan.start", { accountId: outcome.accountId });
      if (options.waitForScan === false) return outcome.accountId;
      await runtime.idle();
      await vi.waitFor(() =>
        expect(
          events.some((e) => e.type === "ScanCompleted" && e.accountId === outcome.accountId),
        ).toBe(true),
      );
      return outcome.accountId;
    },
    call,
    rpc() {
      const { port1, port2 } = new MessageChannel();
      port1.start();
      port2.start();
      const dispose = serveRpc(fromDomPort(port2), silentLogger, runtime.handlers);
      const client = createRpcClient(fromDomPort(port1));
      return {
        client,
        close: () => {
          dispose();
          port1.close();
          port2.close();
        },
      };
    },
    /** Resolves once every sync, and the reading of old mail that follows one, is done. */
    idle: () => runtime.idle(),
    parked: () => parked,
    hold(): () => void {
      let release: () => void = () => {};
      held = new Promise<void>((resolve) => {
        release = resolve;
      });
      return () => {
        held = null;
        release();
      };
    },
    async advance(ms: number, step = 60_000): Promise<void> {
      for (let left = ms; left > 0; left -= step) {
        const by = Math.min(step, left);
        clock.advance(by);
        timer.advance(by);
        await runtime.idle();
      }
    },
    async restart(): Promise<void> {
      await runtime.close();
      runtime = open();
      listen();
      await runtime.idle();
    },
    async committedEventIds(): Promise<string[]> {
      await runtime.close();
      const storage = openStorage(databasePath, key);
      if (!storage.ok) throw storage.error;
      try {
        return (
          storage.value.reader.prepare("SELECT payload FROM outbox WHERE kind = 'event'").all() as {
            payload: string;
          }[]
        ).map((row) => (JSON.parse(row.payload) as { id: string }).id);
      } finally {
        storage.value.close();
      }
    },
    async quit(): Promise<void> {
      await runtime.close();
    },
    async cleanup(): Promise<void> {
      await runtime.close().catch(() => undefined);
      await oauth.close();
      rmSync(dir, { recursive: true, force: true });
    },
    scanned: async () => ((await call("overview.get", {})) as { scanned: number }).scanned,
  };
}
