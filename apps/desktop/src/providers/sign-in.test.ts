// Guards: a provider whose sign-in gives no address or nothing to store, saves after a cancel, or
// cannot give its access back.

import type { SignInRequest } from "@pochimail/accounts/ports/mail-sign-in";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { Offline, ProviderFailed, RateLimited } from "@pochimail/kernel/errors";
import { WorkspaceId } from "@pochimail/kernel/ids";
import { err, ok, unwrap } from "@pochimail/kernel/result";
import { gmail, graph, imap, PROVIDERS } from "@pochimail/providers/registry";
import { createFakeGraphServer } from "@pochimail/testing/fake-graph-server";
import {
  FAKE_IMAP_PASSWORD,
  FAKE_IMAP_USER,
  startFakeImapServer,
} from "@pochimail/testing/fake-imap-server";
import { startFakeOAuthServer } from "@pochimail/testing/fake-oauth-server";
import { loopbackFetch } from "@pochimail/testing/loopback-fetch";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMailAdapters } from "#providers/adapters.ts";
import { createBrowserSignIn } from "#providers/browser-sign-in.ts";
import { DEFAULT_APP_SETTINGS } from "#shared/settings.ts";
import { createProviderNetwork } from "#worker/runtime/provider-network.ts";

const start = async () => {
  const oauth = await startFakeOAuthServer({ address: "person@example.test" });
  const mail = await startFakeImapServer({ user: FAKE_IMAP_USER });
  const outlook = createFakeGraphServer();
  const fakeUrls = {
    authorizeUrl: oauth.authorizeUrl,
    tokenUrl: oauth.tokenUrl,
  };
  const openBrowser = async (url: string) => {
    const page = await fetch(url, { redirect: "manual" });
    // The redirect is only answered once the sign-in waits for it.
    void fetch(page.headers.get("location") ?? "").catch(() => undefined);
  };
  const env = { POCHIMAIL_GOOGLE_CLIENT_ID: "test", POCHIMAIL_MICROSOFT_CLIENT_ID: "test" };
  const network = createProviderNetwork(
    {
      oauthConfigs: {
        [gmail.id]: { ...gmail.oauth, ...fakeUrls, revokeUrl: oauth.revokeUrl },
        [graph.id]: { ...graph.oauth, ...fakeUrls },
      },
      oauthFetch: loopbackFetch,
      fetch: outlook.fetch,
    },
    { now: () => new Date() },
  );
  const adapters = createMailAdapters({
    env,
    openBrowser,
    secrets: createInMemorySecretStore(),
    fetch: network.oauthFetch,
    configOf: network.oauthConfigOf,
    httpOf: network.httpOf,
    unsubscribe: async () => ok(undefined),
    onSkipped: () => undefined,
    settings: { get: async () => ok(DEFAULT_APP_SETTINGS) },
    workspaceId: unwrap(WorkspaceId(`wsp_${crypto.randomUUID()}`)),
    mailCa: mail.endpoint.ca,
  });
  const browser = { env, openBrowser, fetch: network.oauthFetch, configOf: network.oauthConfigOf };
  return { oauth, mail, adapters, browser };
};

let fakes: Awaited<ReturnType<typeof start>>;
beforeAll(async () => {
  fakes = await start();
});
afterAll(async () => {
  fakes.mail.close();
  await fakes.oauth.close();
});

/** What a person gives each provider; one without an entry here fails. */
const requests: Readonly<Record<string, () => SignInRequest>> = {
  [gmail.id]: () => ({ kind: "browser" }),
  [graph.id]: () => ({ kind: "browser" }),
  [imap.id]: () => ({
    kind: "password",
    address: FAKE_IMAP_USER,
    password: FAKE_IMAP_PASSWORD,
    server: { host: "127.0.0.1", port: fakes.mail.endpoint.port },
  }),
};

describe.each(PROVIDERS.map(({ id }) => id))("signing in to %s", (id) => {
  const request = () => {
    const made = requests[id]?.();
    if (made === undefined) throw new Error(`No sign-in request for ${id}`);
    return made;
  };

  it("gives an address and what to store, which can be given back", async () => {
    const signIn = fakes.adapters.signInOf(id);
    const signedIn = await signIn.signIn(request(), new AbortController().signal);
    if (!signedIn.ok) throw new Error(signedIn.error.reason);
    expect(signedIn.value.address).toContain("@");
    expect(signedIn.value.credentials).not.toBe("");
    const revoked = await signIn.revoke(signedIn.value.credentials, new AbortController().signal);
    expect(revoked.ok).toBe(true);
  });

  it("answers cancelled once the person gives up", async () => {
    const signedIn = await fakes.adapters.signInOf(id).signIn(request(), AbortSignal.abort());
    expect(signedIn).toEqual({ ok: false, error: { reason: "cancelled" } });
  });
});

// Guards: a server that is throttled, broken or unreachable being told as a wrong password, or as
// the same thing, on one kind of account and not the others.
describe("a password sign-in that fails", () => {
  it.each([
    ["SELECT", "throttle", "provider-failed"],
    ["SELECT", "refuse", "provider-failed"],
    ["SELECT", "unavailable", "unreachable"],
    ["SELECT", "drop", "unreachable"],
    ["AUTHENTICATE", "server-bug", "provider-failed"],
    ["AUTHENTICATE", "refuse", "wrong-password"],
  ] as const)("answers a %s %s with %s", async (command, fault, reason) => {
    fakes.mail.failNext(command, fault);
    const request = requests[imap.id]?.() as SignInRequest;
    const signedIn = await fakes.adapters
      .signInOf(imap.id)
      .signIn(request, new AbortController().signal);
    expect(signedIn).toEqual({ ok: false, error: { reason } });
  });

  it("answers an untrusted certificate as unreachable", async () => {
    const other = await startFakeImapServer({ user: FAKE_IMAP_USER });
    const request = {
      ...(requests[imap.id]?.() as Extract<SignInRequest, { kind: "password" }>),
      server: { host: "localhost", port: other.endpoint.port },
    };
    const signedIn = await fakes.adapters
      .signInOf(imap.id)
      .signIn(request, new AbortController().signal);
    other.close();
    expect(signedIn).toEqual({ ok: false, error: { reason: "unreachable" } });
  });
});

// Guards: a mailbox that could not be read after the sign-in page being told as an unknown failure.
it.each([new Offline(), new RateLimited(), new ProviderFailed("refused")])(
  "answers $code after a browser sign-in with provider-failed",
  async (failure) => {
    const signIn = createBrowserSignIn(fakes.browser, gmail.id, async () => err(failure));
    const signedIn = await signIn.signIn({ kind: "browser" }, new AbortController().signal);
    expect(signedIn).toEqual({ ok: false, error: { reason: "provider-failed" } });
  },
);
