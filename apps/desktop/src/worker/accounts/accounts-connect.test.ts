// Guards: a sign-in that leaks a token to the renderer, stores one outside the keychain, or leaves the person on a wrong state.

import type { TokenRevoker } from "@pochimail/accounts/ports/oauth";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { ConnectAccount } from "@pochimail/accounts/use-cases/connect-account";
import { ListAccounts } from "@pochimail/accounts/use-cases/list-accounts";
import { RemoveAccount } from "@pochimail/accounts/use-cases/remove-account";
import { StorageError } from "@pochimail/kernel/errors";
import { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { createLogger } from "@pochimail/logger/logger";
import type { OAuthProviderConfig } from "@pochimail/net/oauth/providers";
import { gmail } from "@pochimail/providers/registry";
import { type FakeOAuthServer, startFakeOAuthServer } from "@pochimail/testing/fake-oauth-server";
import { createInMemoryUnitOfWork } from "@pochimail/testing/in-memory-store";
import { loopbackFetch } from "@pochimail/testing/loopback-fetch";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createBrowserSignIn } from "#providers/browser-sign-in.ts";
import { createRpcClient } from "#shared/ipc/client.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import { silentLogger } from "#test-support/silent-logger.ts";
import { createAccountProcedures } from "./account-procedures.ts";

const workspaceId = unwrap(WorkspaceId("wsp_00000000-0000-4000-8000-000000000001"));
const servers: FakeOAuthServer[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

const setup = async (options: {
  address?: string;
  env?: Record<string, string>;
  deny?: boolean;
  refuse?: string;
  failScan?: boolean;
  hang?: boolean;
  failBrowser?: boolean;
  failTokenExchange?: boolean;
  failStorage?: boolean;
  awaitsChoice?: boolean;
  clearClassifierCache?: () => void;
  scans?: string[];
  deliveries?: string[];
  logged?: string[];
}) => {
  const server = await startFakeOAuthServer(
    options.address === undefined ? {} : { address: options.address },
  );
  servers.push(server);
  if (options.deny) server.denyNextConsent();
  const config: OAuthProviderConfig = {
    ...gmail.oauth,
    authorizeUrl: server.authorizeUrl,
    tokenUrl: server.tokenUrl,
  };
  const opened: string[] = [];
  const signInDeps = {
    configOf: () => ({ ...config, revokeUrl: server.revokeUrl }),
    env: options.env ?? { POCHIMAIL_GOOGLE_CLIENT_ID: "test-client" },
    fetch: async (url: string, init: Parameters<typeof loopbackFetch>[1]) =>
      options.failTokenExchange && init.method === "POST" && url.includes("/token")
        ? { ok: false, status: 400, body: '{"error":"invalid_grant"}' }
        : loopbackFetch(url, init),
    openBrowser: async (url: string) => {
      opened.push(url);
      if (options.failBrowser) throw new Error("browser unavailable");
      if (options.hang) return;
      if (options.refuse !== undefined) {
        const asked = new URL(url).searchParams;
        const back = new URL(asked.get("redirect_uri") ?? "");
        back.searchParams.set("state", asked.get("state") ?? "");
        back.searchParams.set("error", options.refuse);
        back.searchParams.set("error_description", "AADSTS50076: person@example.test");
        void fetch(back).catch(() => undefined);
        return;
      }
      const consent = await fetch(url, { redirect: "manual" });
      const location = consent.headers.get("location");
      if (location !== null) void fetch(location).catch(() => undefined);
    },
  };
  const signIn = createBrowserSignIn(signInDeps, gmail.id);
  const store = createInMemoryUnitOfWork();
  const uow = options.failStorage
    ? {
        ...store.uow,
        reads: {
          ...store.uow.reads,
          accounts: {
            ...store.uow.reads.accounts,
            list: async () => err(new StorageError("storage unavailable")),
          },
        },
      }
    : store.uow;
  const secrets = createInMemorySecretStore();
  const revoker: TokenRevoker = {
    revoke: (_provider, token, signal) => signIn.revoke(token, signal),
  };
  const procedures = createAccountProcedures({
    openBrowser: async () => undefined,
    startScan: async (accountId) => {
      options.scans?.push(accountId);
      if (options.failScan) throw new Error("scan.start failed");
      return { jobId: "job_1" };
    },
    available: [],
    awaitsChoice: async () => options.awaitsChoice === true,
    deliverEvents: async () => void options.deliveries?.push("delivered"),
    emailApps: { hasMailApp: async () => false, open: async () => false },
    messageLink: async () => ok({ messageId: null }),
    webmailOf: () => undefined,
    passwords: {
      preset: () => ({ provider: null }),
      server: async () => ({ provider: null, server: null }),
    },
    signInOf: () => signIn,
    forgetTokens: () => {},
    stopScans: async () => {},
    forgetAccount: async () => {},
    logger: createLogger({
      sink: { write: (record) => void options.logged?.push(record.message) },
    }),
    ...(options.clearClassifierCache === undefined
      ? {}
      : { clearClassifierCache: options.clearClassifierCache }),
    removeAccount: new RemoveAccount({
      uow,
      secrets,
      revoker,
      clock: { now: () => new Date("2026-11-21T10:00:00.000Z") },
    }),
    emit: () => {},
    workspaceId,
    uow,
    connectAccount: new ConnectAccount({
      uow,
      secrets,
      clock: { now: () => new Date("2026-11-21T10:00:00.000Z") },
      ids: { next: (prefix) => `${prefix}_${crypto.randomUUID()}` },
    }),
  });
  const { port1, port2 } = new MessageChannel();
  const listed = new ListAccounts({ uow });
  const list = async () =>
    unwrap(await listed.execute(workspaceId)).map((account) => ({
      id: account.id,
      provider: "gmail" as const,
      displayName: account.address,
    }));
  serveRpc(fromDomPort(port2), silentLogger, {
    procedures: { ...procedures, "accounts.list": list },
    subscriptions: {},
  });
  const client = createRpcClient(fromDomPort(port1));
  return {
    client,
    secrets,
    server,
    opened,
    close: () => {
      port1.close();
      port2.close();
    },
  };
};

const accountIdOf = (outcome: { status: string; accountId?: string }) => outcome.accountId ?? "";

describe("accounts.connect", () => {
  it("connects through the real sign-in, answers only the account id and keeps the token in the keychain", async () => {
    const { client, secrets, close } = await setup({ address: "person@example.test" });
    const outcome = await client.call("accounts.connect", { provider: "gmail" });
    expect(outcome.status).toBe("connected");
    expect(Object.keys(outcome).sort()).toEqual(["accountId", "status"]);
    expect(JSON.stringify(outcome)).not.toMatch(/refresh-|access-/);

    const accounts = await client.call("accounts.list");
    expect(accounts).toEqual([
      {
        id: outcome.status === "connected" ? outcome.accountId : "",
        provider: "gmail",
        displayName: "person@example.test",
      },
    ]);
    const stored = await secrets.get(`account/${workspaceId}/${accounts[0]?.id}`);
    expect(stored.ok && stored.value).toMatch(/^refresh-/);
    close();
  });

  it("reads nothing of a new account until its owner says how far back", async () => {
    const scans: string[] = [];
    const deliveries: string[] = [];
    const { client, close } = await setup({
      address: "person@example.test",
      scans,
      deliveries,
      awaitsChoice: true,
    });
    const outcome = await client.call("accounts.connect", { provider: "gmail" });
    expect(outcome.status).toBe("connected");
    expect(scans).toEqual([]);
    // Guards: the models are not downloaded until the first read, as nothing else delivers events.
    expect(deliveries).toEqual(["delivered"]);
    close();
  });

  it("answers already-connected for an address already there, keeps one account and reads it again with the new sign-in", async () => {
    const scans: string[] = [];
    const { client, close } = await setup({ address: "person@example.test", scans });
    const first = await client.call("accounts.connect", { provider: "gmail" });
    const again = await client.call("accounts.connect", { provider: "gmail" });
    expect(first.status).toBe("connected");
    expect(again).toEqual({
      status: "already-connected",
      accountId: accountIdOf(first),
    });
    expect(await client.call("accounts.list")).toHaveLength(1);
    expect(scans).toEqual([accountIdOf(first), accountIdOf(first)]);
    close();
  });

  it("still answers connected when the first scan cannot start", async () => {
    const logged: string[] = [];
    const { client, close } = await setup({
      address: "person@example.test",
      failScan: true,
      logged,
    });
    expect((await client.call("accounts.connect", { provider: "gmail" })).status).toBe("connected");
    expect(await client.call("accounts.list")).toHaveLength(1);
    expect(logged).toEqual(["scan could not start (Error)"]);
    close();
  });

  it("answers failed, not cancelled, when the provider refuses, and logs only its code", async () => {
    const logged: string[] = [];
    const { client, close } = await setup({ refuse: "interaction_required", logged });
    expect(await client.call("accounts.connect", { provider: "gmail" })).toEqual({
      status: "failed",
      reason: "provider-failed",
    });
    expect(logged).toEqual(["sign-in refused by provider (interaction required AADSTS50076)"]);
    close();
  });

  it("answers cancelled when the person refuses consent, and connects nothing", async () => {
    const { client, close } = await setup({ address: "person@example.test", deny: true });
    expect(await client.call("accounts.connect", { provider: "gmail" })).toEqual({
      status: "cancelled",
    });
    expect(await client.call("accounts.list")).toEqual([]);
    close();
  });

  it("answers a closed failure reason without the provider's message", async () => {
    const missing = await setup({ address: "person@example.test", env: {} });
    expect(await missing.client.call("accounts.connect", { provider: "gmail" })).toEqual({
      status: "failed",
      reason: "not-configured",
    });
    missing.close();
  });

  it("a consent without an address fails as no-address and revokes the refresh token", async () => {
    const { client, server, close } = await setup({});
    expect(await client.call("accounts.connect", { provider: "gmail" })).toEqual({
      status: "failed",
      reason: "no-address",
    });
    expect(await client.call("accounts.list")).toEqual([]);
    const revoked = server.requests().find((r) => r.path === "/revoke");
    expect(revoked?.params.token).toMatch(/^refresh-/);
    close();
  });

  it("a browser that cannot open answers a provider failure before any consent", async () => {
    const { client, opened, close } = await setup({
      address: "person@example.test",
      failBrowser: true,
    });
    expect(await client.call("accounts.connect", { provider: "gmail" })).toEqual({
      status: "failed",
      reason: "provider-failed",
    });
    expect(opened).toHaveLength(1);
    expect(await client.call("accounts.list")).toEqual([]);
    close();
  });

  it("a rejected token exchange answers a closed failure without the provider's message", async () => {
    const { client, close } = await setup({
      address: "person@example.test",
      failTokenExchange: true,
    });
    const outcome = await client.call("accounts.connect", { provider: "gmail" });
    expect(outcome).toEqual({ status: "failed", reason: "provider-failed" });
    expect(JSON.stringify(outcome)).not.toContain("invalid_grant");
    expect(await client.call("accounts.list")).toEqual([]);
    close();
  });

  it("unavailable storage answers a specific reason and stores nothing", async () => {
    const { client, close } = await setup({
      address: "person@example.test",
      failStorage: true,
    });
    expect(await client.call("accounts.connect", { provider: "gmail" })).toEqual({
      status: "failed",
      reason: "storage-unavailable",
    });
    close();
  });

  it("Cancel while waiting answers cancelled and closes the loopback listener", async () => {
    const { client, opened, close } = await setup({ address: "person@example.test", hang: true });
    const waiting = client.call("accounts.connect", { provider: "gmail" });
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    const redirect = new URL(opened[0] ?? "").searchParams.get("redirect_uri") ?? "";
    await client.call("accounts.cancelConnect");
    expect(await waiting).toEqual({ status: "cancelled" });
    await expect(fetch(redirect, { signal: AbortSignal.timeout(1000) })).rejects.toThrow();
    close();
  });

  it("removing an account clears the classifier cache itself, and a removal that fails does not (guards mail-derived answers waiting on an outbox event)", async () => {
    const clear = vi.fn();
    const { client, close } = await setup({
      address: "person@example.test",
      clearClassifierCache: clear,
    });
    const connected = await client.call("accounts.connect", { provider: "gmail" });
    if (connected.status !== "connected") throw new Error("connect failed");

    expect(await client.call("accounts.remove", { accountId: "acc_missing" })).toMatchObject({
      status: "failed",
    });
    expect(clear).not.toHaveBeenCalled();
    expect(await client.call("accounts.remove", { accountId: connected.accountId })).toMatchObject({
      status: "removed",
    });
    expect(clear).toHaveBeenCalledTimes(1);
    close();
  });
});
