// Guards: a scan that fails leaving no trace in the logs, or leaving mail content or an address there.

import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { ProviderFailed, StorageError } from "@pochimail/kernel/errors";
import { createLogger, type Logger } from "@pochimail/logger/logger";
import { gmail } from "@pochimail/providers/registry";
import { startFakeOAuthServer } from "@pochimail/testing/fake-oauth-server";
import { loopbackFetch } from "@pochimail/testing/loopback-fetch";
import { afterEach, expect, it, vi } from "vitest";
import type { EventOf } from "#shared/ipc/contract.ts";
import { ALWAYS_VISIBLE } from "#worker/environment/static-environment.ts";
import { createAccountsRuntime } from "#worker/runtime/accounts-runtime.ts";
import { logScanFailure } from "./log-scan-failure.ts";

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

it("a scan that fails after sign-in logs its error code, and says so to the renderer (guards a silent 'could not finish sorting')", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-sync-fail-"));
  cleanups.push(() => rmSync(dir, { recursive: true, force: true }));
  const oauth = await startFakeOAuthServer({ address: "person@example.test" });
  cleanups.push(() => oauth.close());
  const lines: string[] = [];
  const secrets = createInMemorySecretStore();
  const runtime = createAccountsRuntime(
    {
      databasePath: join(dir, "pochimail.db"),
      appVersion: "1.2.0",
      databaseKey: Buffer.from(randomBytes(32)),
      secrets: Object.assign(secrets, {
        protection: async () => ({ level: "os-keychain" as const, backend: "test" }),
      }),
      chooseFolder: async () => null,
      emailApps: { hasMailApp: async () => false, open: async () => false },
      openBrowser: async (url) => {
        const consent = await fetch(url, { redirect: "manual" });
        const location = consent.headers.get("location");
        if (location !== null) void fetch(location).catch(() => undefined);
      },
    },
    {
      env: { POCHIMAIL_GOOGLE_CLIENT_ID: "test-client" },
      activity: ALWAYS_VISIBLE,
      timer: {
        set: (fn, ms) => {
          const h = setTimeout(fn, ms);
          return () => clearTimeout(h);
        },
      },
      logger: createLogger({
        sink: {
          write: (record) => lines.push(`${record.message} ${JSON.stringify(record.fields)}`),
        },
      }),
      classifier: createFakeClassifier(),
      network: {
        oauthConfigs: {
          [gmail.id]: {
            ...gmail.oauth,
            authorizeUrl: oauth.authorizeUrl,
            tokenUrl: oauth.tokenUrl,
            revokeUrl: oauth.revokeUrl,
          },
        },
        oauthFetch: loopbackFetch,
        fetch: async () => new Response("{}", { status: 403 }),
      },
    },
  );
  if (runtime === undefined) throw new Error("the runtime did not open");
  cleanups.push(() => runtime.close());
  const events: EventOf<"app.events">[] = [];
  runtime.handlers.subscriptions["app.events"]?.(undefined, (event) => events.push(event));

  const outcome = await runtime.handlers.procedures["accounts.connect"]?.({ provider: "gmail" });
  expect(outcome?.status).toBe("connected");
  if (outcome?.status !== "connected") return;
  await runtime.handlers.procedures["scan.start"]?.({ accountId: outcome.accountId });
  await runtime.idle();
  await vi.waitFor(() => expect(events.some((e) => e.type === "ScanFailed")).toBe(true));
  expect(lines.some((l) => l.includes("scan failed") && l.includes("provider.failed"))).toBe(true);
});

it.each([
  new ProviderFailed("rejected owner@example.com"),
  new StorageError("write failed", { cause: new TypeError("bad value owner@example.com") }),
])("logs no message of %s", (error) => {
  const written = vi.fn();
  logScanFailure({ error: written } as unknown as Logger, error);
  expect(written).toHaveBeenCalledOnce();
  expect(JSON.stringify(written.mock.calls)).not.toMatch(/example|rejected|write failed|bad value/);
});
