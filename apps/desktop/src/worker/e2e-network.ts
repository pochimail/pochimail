import { oauthProviderConfig } from "@pochimail/net/oauth/providers";
import { e2eSeam } from "../shared/e2e-seam.ts";
import type { AccountsRuntimeOptions } from "./accounts-runtime.ts";

const GMAIL_HOST = "https://gmail.googleapis.com";

/** The real-mode E2E's network: the OAuth and Gmail clients talk to the fake servers a test started. Undefined in every other build. */
export const e2eNetwork = (
  env: Readonly<Record<string, string | undefined>>,
): AccountsRuntimeOptions["network"] | undefined => {
  const seam = e2eSeam(env);
  if (seam === undefined) return undefined;
  return {
    oauthConfig: { ...oauthProviderConfig("google"), ...seam.oauth },
    oauthFetch: async (url, init) => {
      const response = await fetch(url, {
        method: init.method,
        ...(init.headers === undefined ? {} : { headers: init.headers }),
        ...(init.body === undefined ? {} : { body: init.body }),
      });
      return { ok: response.ok, status: response.status, body: await response.text() };
    },
    gmailFetch: (url, init) =>
      fetch(
        url.startsWith(GMAIL_HOST) ? `${seam.gmailOrigin}${url.slice(GMAIL_HOST.length)}` : url,
        init,
      ),
  };
};

/** Opens the fake consent page like a browser that approves at once: no window, and the redirect lands on the sign-in's loopback. Undefined in every other build. */
export const e2eOpenBrowser = (
  env: Readonly<Record<string, string | undefined>>,
): ((url: string) => Promise<void>) | undefined => {
  if (e2eSeam(env) === undefined) return undefined;
  return async (url) => {
    const consent = await fetch(url, { redirect: "manual" });
    const location = consent.headers.get("location");
    if (location !== null) void fetch(location).catch(() => undefined);
  };
};
