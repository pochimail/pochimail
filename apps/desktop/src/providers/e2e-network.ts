import { gmail } from "@pochimail/providers/registry";
import type { ProviderNetworkOverrides } from "#providers/adapter-types.ts";
import { causeName } from "#shared/cause-name.ts";
import { e2eSeam } from "#shared/e2e-seam.ts";

const API_ORIGIN = `https://${gmail.hosts[0]}`;

export const e2eNetwork = (
  env: Readonly<Record<string, string | undefined>>,
): (ProviderNetworkOverrides & { readonly mailCa?: string }) | undefined => {
  const seam = e2eSeam(env);
  if (seam === undefined) return undefined;
  return {
    ...(seam.mailCa === undefined ? {} : { mailCa: seam.mailCa }),
    oauthConfigs: { [gmail.id]: { ...gmail.oauth, ...seam.oauth } },
    oauthFetch: async (url, init) => {
      const response = await fetch(url, {
        method: init.method,
        ...(init.headers === undefined ? {} : { headers: init.headers }),
        ...(init.body === undefined ? {} : { body: init.body }),
      });
      return { ok: response.ok, status: response.status, body: await response.text() };
    },
    fetch: (url, init) =>
      fetch(
        url.startsWith(API_ORIGIN) ? `${seam.apiOrigin}${url.slice(API_ORIGIN.length)}` : url,
        init,
      ),
  };
};

export const e2eOpenBrowser = (
  env: Readonly<Record<string, string | undefined>>,
): ((url: string) => Promise<void>) | undefined => {
  if (e2eSeam(env) === undefined) return undefined;
  return async (url) => {
    const consent = await fetch(url, { redirect: "manual" });
    const location = consent.headers.get("location");
    if (location !== null)
      void fetch(location).catch((cause: unknown) => {
        console.warn(`e2e consent redirect failed (${causeName(cause)})`);
      });
  };
};
