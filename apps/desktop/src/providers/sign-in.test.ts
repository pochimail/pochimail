// Guards: a provider whose sign-in gives no address or nothing to store, saves after a cancel, or
// cannot give its access back.

import type { SignInRequest } from "@pochimail/accounts/ports/mail-sign-in";
import { createInMemorySecretStore } from "@pochimail/accounts/testing/in-memory-secret-store";
import { WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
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
    openBrowser: async (url) => {
      const page = await fetch(url, { redirect: "manual" });
      // The redirect is only answered once the sign-in waits for it.
      void fetch(page.headers.get("location") ?? "").catch(() => undefined);
    },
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
  return { oauth, mail, adapters };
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
