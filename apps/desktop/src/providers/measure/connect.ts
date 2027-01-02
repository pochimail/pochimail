import { createGmailProvider } from "@pochimail/gmail/provider";
import { createGraphProvider } from "@pochimail/graph/provider";
import { providerAt, resolvePreset } from "@pochimail/imap/presets";
import { createImapProvider } from "@pochimail/imap/provider";
import type { CancelSignal } from "@pochimail/kernel/common";
import { AccountId, WorkspaceId } from "@pochimail/kernel/ids";
import { ok, unwrap } from "@pochimail/kernel/result";
import { createHostAllowlist } from "@pochimail/net/egress/allowlist";
import { createHttpClient } from "@pochimail/net/egress/http-client";
import { createRateLimitedClient, systemSleep } from "@pochimail/net/egress/rate-limit";
import { platformFetch } from "@pochimail/net/oauth/http";
import { clientIdFrom } from "@pochimail/net/oauth/providers";
import { OAuthSignIn } from "@pochimail/net/oauth/sign-in";
import { createAccessTokenSource } from "@pochimail/net/oauth/tokens";
import { gmail, graph, MAIL_HOSTS } from "@pochimail/providers/registry";
import type { Target } from "#providers/measure/report.ts";

/** What the person running the script is asked. */
export interface Prompt {
  readonly say: (line: string) => void;
  readonly ask: (question: string) => Promise<string>;
  readonly askSecret: (question: string) => Promise<string>;
}

const owner = {
  workspaceId: unwrap(WorkspaceId("ws_measure")),
  accountId: unwrap(AccountId("acc_measure")),
};

const THROTTLE_STATUSES = new Set([403, 429, 503]);

/** The registration's paced client, counting what it sends. */
function countingHttp(quota: typeof gmail.quota | typeof graph.quota) {
  let requests = 0;
  const throttled: number[] = [];
  const inner = createHttpClient({
    allowlist: createHostAllowlist(MAIL_HOSTS),
    fetch: async (url, init) => {
      requests += 1;
      const response = await fetch(url, init);
      if (THROTTLE_STATUSES.has(response.status)) throttled.push(response.status);
      return response;
    },
  });
  const http = createRateLimitedClient({
    inner,
    quota,
    clock: { now: () => new Date() },
    random: Math.random,
    sleep: systemSleep,
  });
  return { http, requests: () => requests, throttled: () => throttled };
}

/** A browser sign-in for reading only. The tokens stay in memory and end with the run. */
async function tokensOf(
  config: typeof gmail.oauth | typeof graph.oauth,
  { say }: Prompt,
  signal: CancelSignal,
) {
  const oauthFetch = platformFetch(MAIL_HOSTS);
  const signIn = new OAuthSignIn({
    env: process.env,
    fetch: oauthFetch,
    openBrowser: async (url) => say(`Open this address in your browser to sign in:\n${url}`),
  });
  const grant = unwrap(await signIn.execute({ tier: "read", config }, signal));
  let refreshToken = grant.refreshToken;
  return createAccessTokenSource({
    config,
    clientId: unwrap(clientIdFrom(config, process.env)),
    env: process.env,
    secretKey: "measure",
    secrets: {
      get: async () => ok(refreshToken),
      set: async (_key, value) => {
        refreshToken = value;
        return ok(undefined);
      },
    },
    fetch: oauthFetch,
    grantedScopes: grant.scopes,
  });
}

async function gmailTarget(prompt: Prompt, signal: CancelSignal): Promise<Target> {
  const tokens = await tokensOf(gmail.oauth, prompt, signal);
  const { http, ...counted } = countingHttp(gmail.quota);
  // The address only builds links to Gmail's pages, which this never asks for.
  const provider = createGmailProvider({ ...owner, http, tokens, address: "me" });
  return { provider, ...counted };
}

async function outlookTarget(prompt: Prompt, signal: CancelSignal): Promise<Target> {
  const tokens = await tokensOf(graph.oauth, prompt, signal);
  const { http, ...counted } = countingHttp(graph.quota);
  const provider = createGraphProvider({ ...owner, http, tokens });
  return { provider, ...counted };
}

async function imapTarget({ ask, askSecret }: Prompt, signal: CancelSignal): Promise<Target> {
  const address = await ask("Email address: ");
  const preset = resolvePreset(address);
  const host = preset?.host ?? (await ask("IMAP server: "));
  const port = preset?.port ?? Number((await ask("Port (993): ")) || 993);
  const password = await askSecret(providerAt(host) === null ? "Password: " : "App password: ");
  const provider = unwrap(
    await createImapProvider(
      {
        ...owner,
        endpoint: { host, port },
        user: address,
        auth: {
          kind: "password",
          secrets: {
            get: async () => ok(password),
            set: async () => ok(undefined),
            remove: async () => ok(undefined),
          },
          key: "measure",
        },
      },
      signal,
    ),
  );
  return { provider, requests: () => null, throttled: () => [] };
}

export const TARGETS: Readonly<
  Record<string, (prompt: Prompt, signal: CancelSignal) => Promise<Target>>
> = { gmail: gmailTarget, outlook: outlookTarget, imap: imapTarget };
