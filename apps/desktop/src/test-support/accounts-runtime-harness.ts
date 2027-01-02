import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import type { Classifier } from "@pochimail/classification/ports/classifier";
import { createFakeClassifier } from "@pochimail/classification/testing/fake-ai";
import { openStorage } from "@pochimail/db/open-storage";
import { createLogger } from "@pochimail/logger/logger";
import type { Fetch } from "@pochimail/net/egress/http-client";
import { gmail, graph } from "@pochimail/providers/registry";
import { createFakeGmailServer, type FakeGmailServer } from "@pochimail/testing/fake-gmail-server";
import type { createFakeGraphServer } from "@pochimail/testing/fake-graph-server";
import { type FakeOAuthServer, startFakeOAuthServer } from "@pochimail/testing/fake-oauth-server";
import { loopbackFetch } from "@pochimail/testing/loopback-fetch";
import { vi } from "vitest";
import { createRpcClient, type RpcClient } from "#shared/ipc/client.ts";
import type { EventOf } from "#shared/ipc/contract.ts";
import type { EmailTarget } from "#shared/ipc/open-browser.ts";
import { serveRpc } from "#shared/ipc/server.ts";
import { fromDomPort } from "#shared/ipc/transport.ts";
import type { OsScopeMessage } from "#shared/os-scope.ts";
import { ALWAYS_VISIBLE } from "#worker/environment/static-environment.ts";
import { createAccountsRuntime } from "#worker/runtime/accounts-runtime.ts";
import { createHold, type Hold } from "./hold.ts";
import { readingOnConnect } from "./reading-on-connect.ts";
import { silentLogger } from "./silent-logger.ts";
import { TEST_QUOTAS } from "./test-quotas.ts";

type AppEvent = EventOf<"app.events">;

export interface RuntimeHarness {
  readonly client: RpcClient;
  readonly events: readonly AppEvent[];
  readonly scopes: readonly OsScopeMessage[];
  readonly oauth: FakeOAuthServer;
  /** Web pages the app asked the system browser to show, sign-in aside. */
  readonly opened: readonly string[];
  /** Emails the app asked to open. */
  readonly emails: readonly EmailTarget[];
  readonly secrets: ReturnType<typeof createInMemorySecretStore>;
  mailbox(address: string): FakeGmailServer;
  /** Gives one Outlook address its own mailbox; the others share `options.outlook`. */
  outlookMailbox(address: string, server: ReturnType<typeof createFakeGraphServer>): void;
  fill(address: string, count: number): void;
  connect(address: string): Promise<string>;
  refuseGmail(address: string, refuse: ((url: string) => boolean) | undefined): void;
  holdGmail(address: string, when: (url: string) => boolean): Hold;
  holdConsent(): Hold;
  holdRevocation(): Hold;
  readonly logs: readonly string[];
  setRevocationOffline(offline: boolean): void;
  rowsOf(accountId: string): number;
  sql(statement: string, ...parameters: string[]): unknown[];
  setGmailOffline(offline: boolean): void;
  pickFolder(folder: string | null): void;
  idle(): Promise<void>;
  /** Quits the app and starts it again on the same data; `client` and `events` are the new run's. */
  restart(): Promise<void>;
  close(): Promise<void>;
}

export const eventually = (assertion: () => void): Promise<void> =>
  vi.waitFor(assertion, { timeout: 10_000 });

const started: RuntimeHarness[] = [];
const servers: FakeOAuthServer[] = [];

export const closeHarnesses = async (): Promise<void> => {
  for (const harness of started.splice(0)) await harness.close();
  await Promise.all(servers.splice(0).map((server) => server.close()));
};

const emailOf = (idToken: string): string | undefined => {
  const payload = idToken.split(".")[1];
  if (payload === undefined) return undefined;
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    email?: string;
  };
  return claims.email;
};

const unauthorized = (): Awaited<ReturnType<Fetch>> => ({
  status: 401,
  ok: false,
  text: async () => JSON.stringify({ error: { code: 401 } }),
});

export const startRuntimeHarness = async (
  options: {
    readonly classifier?: Classifier;
    /** A fake Outlook mailbox; also configures the Microsoft client id. */
    readonly outlook?: ReturnType<typeof createFakeGraphServer>;
    /** Whether this computer has an app that opens an email by its Message-ID. */
    readonly mailApp?: boolean;
    /** The certificate of a fake IMAP server on 127.0.0.1. */
    readonly mailCa?: string;
    /** Statements run on the database before the runtime opens it, as an earlier launch would have. */
    readonly seed?: readonly string[];
  } = {},
): Promise<RuntimeHarness> => {
  const dir = mkdtempSync(join(tmpdir(), "pochimail-accounts-"));
  const databasePath = join(dir, "pochimail.db");
  const key = randomBytes(32);
  const oauth = await startFakeOAuthServer();
  servers.push(oauth);
  const opened: string[] = [];
  const emails: EmailTarget[] = [];
  const secrets = createInMemorySecretStore();

  const mailboxes = new Map<string, FakeGmailServer>();
  const mailbox = (address: string): FakeGmailServer => {
    let server = mailboxes.get(address);
    if (server === undefined) {
      server = createFakeGmailServer();
      mailboxes.set(address, server);
    }
    return server;
  };
  const outlookMailboxes = new Map<string, ReturnType<typeof createFakeGraphServer>>();
  const addressOfRefresh = new Map<string, string>();
  const addressOfAccess = new Map<string, string>();
  const refusals = new Map<string, (url: string) => boolean>();
  const holds = new Map<string, { when: (url: string) => boolean; hold: Hold }>();
  const logs: string[] = [];
  let consent: Hold | undefined;
  let revocation: Hold | undefined;
  let revocationOffline = false;
  let pickedFolder: string | null = null;
  let gmailOffline = false;
  const scopes: OsScopeMessage[] = [];
  const sql = (statement: string, ...parameters: string[]): unknown[] => {
    const storage = openStorage(databasePath, key);
    if (!storage.ok) throw storage.error;
    try {
      const prepared = storage.value.writer.prepare(statement);
      return prepared.reader ? prepared.all(...parameters) : [prepared.run(...parameters)];
    } finally {
      storage.value.close();
    }
  };
  for (const statement of options.seed ?? []) sql(statement);

  const learn = (body: string, usedRefreshToken: string | null): void => {
    const tokens = JSON.parse(body) as {
      access_token?: string;
      refresh_token?: string;
      id_token?: string;
    };
    const address =
      tokens.id_token === undefined
        ? addressOfRefresh.get(usedRefreshToken ?? "")
        : emailOf(tokens.id_token);
    if (address === undefined) return;
    if (tokens.refresh_token !== undefined) addressOfRefresh.set(tokens.refresh_token, address);
    if (tokens.access_token !== undefined) addressOfAccess.set(tokens.access_token, address);
  };
  const oauthFetch: typeof loopbackFetch = async (url, init) => {
    if (url === oauth.revokeUrl) await revocation?.wait();
    if (revocationOffline && url === oauth.revokeUrl) throw new Error("offline");
    const response = await loopbackFetch(url, init);
    if (url === oauth.tokenUrl && response.ok)
      learn(response.body, new URLSearchParams(init.body ?? "").get("refresh_token"));
    return response;
  };
  const addressBehind = (init: Parameters<Fetch>[1]) =>
    addressOfAccess.get(
      (init.headers?.authorization ?? init.headers?.Authorization ?? "").replace("Bearer ", ""),
    );
  const outlookFetch: Fetch = async (url, init) => {
    const own = outlookMailboxes.get(addressBehind(init) ?? "") ?? options.outlook;
    if (own === undefined) return unauthorized();
    return own.fetch(url, init);
  };
  const gmailFetch: Fetch = async (url, init) => {
    if (gmailOffline) throw new Error("offline");
    const address = addressBehind(init);
    if (address === undefined) return unauthorized();
    if (refusals.get(address)?.(url) === true) return unauthorized();
    const hold = holds.get(address);
    if (hold?.when(url) === true) await hold.hold.wait(init.signal);
    return mailbox(address).fetch(url, init);
  };

  const events: AppEvent[] = [];
  const open = () => {
    const created = createAccountsRuntime(
      {
        databasePath,
        appVersion: "1.2.0",
        databaseKey: Buffer.from(key),
        secrets: Object.assign(secrets, {
          protection: async () => ({ level: "os-keychain" as const, backend: "test" }),
        }),
        chooseFolder: async () => pickedFolder,
        emailApps: {
          hasMailApp: async () => options.mailApp ?? false,
          open: async (target) => {
            emails.push(target);
            return true;
          },
        },
        openBrowser: async (url) => {
          // Only the fake sign-in server is visited; any other page is just noted.
          if (!url.startsWith(oauth.authorizeUrl)) {
            opened.push(url);
            return;
          }
          const held = consent;
          const answer = async () => {
            await held?.wait();
            const page = await fetch(url, { redirect: "manual" });
            const location = page.headers.get("location");
            if (location !== null) void fetch(location).catch(() => undefined);
          };
          if (held === undefined) await answer();
          else void answer().catch(() => undefined);
        },
      },
      {
        env: {
          POCHIMAIL_GOOGLE_CLIENT_ID: "test-client",
          ...(options.outlook === undefined
            ? {}
            : { POCHIMAIL_MICROSOFT_CLIENT_ID: "test-client" }),
        },
        activity: ALWAYS_VISIBLE,
        timer: {
          set: (fn, ms) => {
            const handle = setTimeout(fn, ms);
            return () => clearTimeout(handle);
          },
        },
        logger: createLogger({
          sink: { write: (record) => void logs.push(JSON.stringify(record)) },
        }),
        classifier: options.classifier ?? createFakeClassifier(),
        postOsScope: (message) => void scopes.push(message),
        network: {
          quotas: TEST_QUOTAS,
          oauthConfigs: {
            [gmail.id]: {
              ...gmail.oauth,
              authorizeUrl: oauth.authorizeUrl,
              tokenUrl: oauth.tokenUrl,
              revokeUrl: oauth.revokeUrl,
            },
            ...(options.outlook === undefined
              ? {}
              : {
                  [graph.id]: {
                    ...graph.oauth,
                    authorizeUrl: oauth.authorizeUrl,
                    tokenUrl: oauth.tokenUrl,
                  },
                }),
          },
          oauthFetch,
          fetch: (url, init) =>
            options.outlook !== undefined && graph.hosts.some((host) => host === new URL(url).host)
              ? outlookFetch(url, init)
              : gmailFetch(url, init),
          ...(options.mailCa === undefined ? {} : { mailCa: options.mailCa }),
        },
      },
    );
    if (created === undefined) throw new Error("the runtime did not open");
    const { port1, port2 } = new MessageChannel();
    port1.start();
    port2.start();
    serveRpc(fromDomPort(port2), silentLogger, created.handlers);
    const client = readingOnConnect(createRpcClient(fromDomPort(port1)));
    client.subscribe("app.events", undefined, (event) => events.push(event));
    return { runtime: created, client };
  };
  let app = open();

  const harness: RuntimeHarness = {
    get client() {
      return app.client;
    },
    scopes,
    events,
    oauth,
    opened,
    emails,
    secrets,
    mailbox,
    outlookMailbox: (address, server) => void outlookMailboxes.set(address, server),
    fill: (address, count) => {
      for (let n = 1; n <= count; n += 1) {
        mailbox(address).add({
          id: `${address.split("@")[0]}-${n}`,
          threadId: `${address.split("@")[0]}-t${n}`,
          receivedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
          from: "sender@example.test",
          to: [address],
          subject: "",
          snippet: "",
          hasListUnsubscribe: false,
          opened: false,
        });
      }
    },
    connect: async (address) => {
      oauth.signInAs(address);
      const outcome = await app.client.call("accounts.connect", { provider: "gmail" });
      if (outcome.status !== "connected" && outcome.status !== "already-connected")
        throw new Error(`connect answered ${outcome.status}`);
      return outcome.accountId;
    },
    refuseGmail: (address, refuse) => {
      if (refuse === undefined) refusals.delete(address);
      else refusals.set(address, refuse);
    },
    holdGmail: (address, when) => {
      const hold = createHold();
      holds.set(address, { when, hold });
      return hold;
    },
    holdConsent: () => {
      consent = createHold();
      return consent;
    },
    holdRevocation: () => {
      revocation = createHold();
      return revocation;
    },
    logs,
    setRevocationOffline: (offline) => {
      revocationOffline = offline;
    },
    sql,
    rowsOf: (accountId) => {
      const tables = harness.sql("SELECT name FROM sqlite_master WHERE type = 'table'") as {
        name: string;
      }[];
      const count = (name: string, column: string): number =>
        (
          harness.sql(`SELECT count(*) AS n FROM "${name}" WHERE ${column} = ?`, accountId)[0] as {
            n: number;
          }
        ).n;
      let rows =
        count("account", "id") +
        (
          harness.sql(
            `SELECT count(*) AS n FROM outbox WHERE account_id = ? AND payload NOT LIKE '%"state":"disconnected"%'`,
            accountId,
          )[0] as { n: number }
        ).n;
      for (const { name } of tables) {
        if (name === "action_log" || name === "account" || name === "outbox") continue;
        const columns = harness.sql(`PRAGMA table_info("${name}")`) as { name: string }[];
        if (columns.some((column) => column.name === "account_id"))
          rows += count(name, "account_id");
      }
      return rows;
    },
    setGmailOffline: (offline) => {
      gmailOffline = offline;
    },
    pickFolder: (folder) => {
      pickedFolder = folder;
    },
    idle: () => app.runtime.idle(),
    restart: async () => {
      await app.runtime.close();
      events.length = 0;
      app = open();
    },
    close: async () => {
      await app.runtime.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
  started.push(harness);
  return harness;
};
