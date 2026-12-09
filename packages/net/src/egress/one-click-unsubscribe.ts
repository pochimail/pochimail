import { request } from "node:https";
import { BlockList, isIP } from "node:net";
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

/** One POST of `body` to `url`, connected to `address` itself so the name is never resolved again. */
export type OneClickPost = (
  url: URL,
  address: string,
  body: string,
  signal: AbortSignal,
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

/** Every special-purpose range that is not globally reachable (IANA registries); mapped v4 is checked as v4. */
const NOT_PUBLIC = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  NOT_PUBLIC.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 32],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const)
  NOT_PUBLIC.addSubnet(network, prefix, "ipv6");

/** Private, loopback, link-local, shared, documentation, translated, multicast, reserved and unspecified addresses. */
const isPrivateAddress = (raw: string): boolean => {
  const address = raw.replace(/^\[|\]$/g, "").toLowerCase();
  const family = isIP(address);
  if (family === 0) return false;
  return NOT_PUBLIC.check(address, family === 4 ? "ipv4" : "ipv6");
};

const isLocalName = (host: string): boolean =>
  host === "localhost" ||
  host.endsWith(".localhost") ||
  host.endsWith(".local") ||
  !host.includes(".");

const statusError = (status: number): OneClickError | undefined => {
  if (status >= 300 && status < 400) return "redirected";
  return status < 200 || status >= 300 ? "rejected" : undefined;
};

/** The real POST: TLS to the checked address under the URL's name; no cookies, no Referer, no redirect followed, response discarded. */
const postToAddress: OneClickPost = (url, address, body, signal) =>
  new Promise((resolve, reject) => {
    const sent = request(
      {
        host: address,
        servername: url.hostname,
        port: url.port === "" ? 443 : Number(url.port),
        path: `${url.pathname}${url.search}`,
        method: "POST",
        headers: {
          host: url.host,
          "content-type": "application/x-www-form-urlencoded",
          "content-length": Buffer.byteLength(body),
        },
        signal,
      },
      (response) => {
        response.resume();
        resolve({ status: response.statusCode ?? 0 });
      },
    );
    sent.on("error", reject);
    sent.end(body);
  });

const post = async (
  transport: OneClickPost,
  url: URL,
  address: string,
  timeoutMs: number,
): Promise<Result<void, OneClickError>> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const reply = await transport(url, address, BODY, controller.signal);
    const failure = statusError(reply.status);
    return failure === undefined ? ok(undefined) : err(failure);
  } catch {
    return err("unreachable");
  } finally {
    clearTimeout(timer);
  }
};

/** The URL to POST to: the https one of the header, only for a message that offers one-click. */
const targetOf = (headers: OneClickHeaders): Result<URL, OneClickError> => {
  if (!/List-Unsubscribe=One-Click/i.test(headers.listUnsubscribePost ?? ""))
    return err("no-one-click");
  let url: URL;
  try {
    url = new URL(httpsTargetOf(headers.listUnsubscribe) ?? "");
  } catch {
    return err("no-one-click");
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "")
    return err("not-https");
  return ok(url);
};

/** The address to connect to: the name is no IP literal or local name, and resolves only to public addresses. */
const publicAddressOf = async (
  host: string,
  resolve: ResolveAll,
): Promise<Result<string, OneClickError>> => {
  if (isIP(host.replace(/^\[|\]$/g, "")) !== 0 || isLocalName(host)) return err("blocked-address");
  let addresses: readonly string[];
  try {
    addresses = await resolve(host);
  } catch {
    return err("unreachable");
  }
  const [first] = addresses;
  return first === undefined || addresses.some(isPrivateAddress)
    ? err("blocked-address")
    : ok(first);
};

/**
 * The one dedicated path for RFC 8058 one-click unsubscribe (ADR 0013, docs/security.md): a POST of
 * `List-Unsubscribe=One-Click` to the exact `https` URL of the message's own header, only when the
 * message carries `List-Unsubscribe-Post`. No cookies, no redirects, no Referer, no IP literal or private
 * address. The name is resolved once and the connection goes to that checked address. Short timeout,
 * response discarded. Logs the outcome and the host only, never the URL.
 */
export const createOneClickUnsubscribe = (options: {
  readonly post?: OneClickPost;
  readonly resolve: ResolveAll;
  readonly logger?: Logger;
  readonly timeoutMs?: number;
}): ((headers: OneClickHeaders) => Promise<Result<void, OneClickError>>) => {
  const transport = options.post ?? postToAddress;
  return async (headers) => {
    const target = targetOf(headers);
    if (!target.ok) return target;
    const url = target.value;
    const host = canonicalHost(url.hostname);
    const address = await publicAddressOf(host, options.resolve);
    if (!address.ok) {
      if (address.error === "blocked-address")
        options.logger?.warn(`One-click unsubscribe refused: ${host}`);
      return address;
    }
    const sent = await post(transport, url, address.value, options.timeoutMs ?? 8_000);
    if (sent.ok) options.logger?.info(`One-click unsubscribe sent: ${host}`);
    return sent;
  };
};
