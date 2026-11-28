import { isIP } from "node:net";
import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { canonicalHost } from "./allowlist.ts";

/** Why a request was not sent or not accepted; never carries the URL. */
export type OneClickError =
  | "no-one-click"
  | "not-https"
  | "blocked-address"
  | "redirected"
  | "rejected"
  | "unreachable";

export interface OneClickHeaders {
  /** The raw `List-Unsubscribe` header value. */
  readonly listUnsubscribe: string;
  /** The raw `List-Unsubscribe-Post` header value; without it the message does not offer one-click. */
  readonly listUnsubscribePost: string | undefined;
}

export interface OneClickFetchInit {
  readonly method: "POST";
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  readonly redirect: "error";
  readonly credentials: "omit";
  readonly referrerPolicy: "no-referrer";
  readonly signal: AbortSignal;
}
export type OneClickFetch = (
  url: string,
  init: OneClickFetchInit,
) => Promise<{ readonly status: number }>;

/** Every address a host name resolves to. */
export type ResolveAll = (host: string) => Promise<readonly string[]>;

const BODY = "List-Unsubscribe=One-Click";

/** The first `<https://…>` of a `List-Unsubscribe` header: the exact URL to POST to (RFC 8058). */
export const httpsTargetOf = (header: string): string | undefined => {
  const urls = [...header.matchAll(/<([^<>\s]+)>/g)].map((m) => m[1] ?? "");
  return (
    urls.find((u) => u.toLowerCase().startsWith("https:")) ?? urls.find((u) => /^http:/i.test(u))
  );
};

const PRIVATE_V4 = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^(22[4-9]|2[3-5]\d)\./,
];

/** Loopback, private, link-local, unique-local, multicast and unspecified addresses, v4 and v6 (including mapped v4). */
export const isPrivateAddress = (raw: string): boolean => {
  const address = raw.replace(/^\[|\]$/g, "").toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(address)?.[1];
  if (mapped !== undefined) return isPrivateAddress(mapped);
  if (isIP(address) === 4) return PRIVATE_V4.some((re) => re.test(address));
  if (isIP(address) === 6)
    return (
      address === "::" ||
      address === "::1" ||
      /^f[cd]/.test(address) ||
      /^fe[89ab]/.test(address) ||
      address.startsWith("ff")
    );
  return false;
};

const isLocalName = (host: string): boolean =>
  host === "localhost" ||
  host.endsWith(".localhost") ||
  host.endsWith(".local") ||
  !host.includes(".");

/**
 * The one dedicated path for RFC 8058 one-click unsubscribe (ADR 0013, docs/security.md): a POST of
 * `List-Unsubscribe=One-Click` to the exact `https` URL of the message's own header, only when the
 * message carries `List-Unsubscribe-Post`. No cookies, no redirects, no Referer, no IP literal or private
 * address, short timeout, response discarded. Logs the outcome and the host only, never the URL.
 */
export const createOneClickUnsubscribe = (options: {
  readonly fetch?: OneClickFetch;
  readonly resolve: ResolveAll;
  readonly logger?: Logger;
  readonly timeoutMs?: number;
}): ((headers: OneClickHeaders) => Promise<Result<void, OneClickError>>) => {
  const transport = options.fetch ?? (globalThis.fetch as unknown as OneClickFetch);
  return async ({ listUnsubscribe, listUnsubscribePost }) => {
    if (!/List-Unsubscribe=One-Click/i.test(listUnsubscribePost ?? "")) return err("no-one-click");
    const target = httpsTargetOf(listUnsubscribe);
    let url: URL;
    try {
      url = new URL(target ?? "");
    } catch {
      return err("no-one-click");
    }
    if (url.protocol !== "https:" || url.username !== "" || url.password !== "")
      return err("not-https");
    const host = canonicalHost(url.hostname);
    if (isIP(host.replace(/^\[|\]$/g, "")) !== 0 || isLocalName(host)) {
      options.logger?.warn(`One-click unsubscribe refused: ${host}`);
      return err("blocked-address");
    }
    let addresses: readonly string[];
    try {
      addresses = await options.resolve(host);
    } catch {
      return err("unreachable");
    }
    if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
      options.logger?.warn(`One-click unsubscribe refused: ${host}`);
      return err("blocked-address");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 8_000);
    try {
      const reply = await transport(url.href, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: BODY,
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      if (reply.status >= 300 && reply.status < 400) return err("redirected");
      if (reply.status < 200 || reply.status >= 300) return err("rejected");
      options.logger?.info(`One-click unsubscribe sent: ${host}`);
      return ok(undefined);
    } catch (error) {
      const redirect =
        error instanceof TypeError && /redirect/i.test(String(error.cause ?? error.message));
      return err(redirect ? "redirected" : "unreachable");
    } finally {
      clearTimeout(timer);
    }
  };
};
