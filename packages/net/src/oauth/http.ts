import type { CancelSignal } from "@pochimail/kernel/common";
import { createHostAllowlist } from "../egress/allowlist.ts";
import { createHttpClient, type HttpClient, type HttpClientError } from "../egress/http-client.ts";

export interface HttpResponse {
  readonly ok: boolean;
  readonly status: number;
  readonly body: string;
}

export type FetchLike = (
  url: string,
  init: {
    readonly method: "POST" | "GET";
    readonly headers?: Readonly<Record<string, string>>;
    readonly body?: string;
    readonly signal?: CancelSignal;
  },
) => Promise<HttpResponse>;

const DEFAULT_OAUTH_REQUEST_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RESPONSE_BYTES = 64 * 1024;

interface OAuthFetchOptions {
  readonly timeoutMs?: number;
  readonly maxResponseBytes?: number;
}

const oauthRequestError = (error: HttpClientError): Error => {
  switch (error.kind) {
    case "blocked":
      return new Error("OAuth request to a host outside the egress allow-list");
    case "timeout":
      return new Error("OAuth request timed out");
    case "cancelled":
      return new Error("Request cancelled");
    case "request-failed":
      return new Error(`OAuth request failed: ${error.message}`);
  }
};

export const createOAuthFetch = (http: HttpClient, options: OAuthFetchOptions = {}): FetchLike => {
  const timeoutMs = options.timeoutMs ?? DEFAULT_OAUTH_REQUEST_TIMEOUT_MS;
  const maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  return async (url, init) => {
    const controller = new AbortController();
    const abort = (): void => controller.abort();
    if (init.signal?.aborted === true) controller.abort();
    init.signal?.addEventListener("abort", abort, { once: true });
    try {
      const result = await http.request({
        url,
        method: init.method,
        timeoutMs,
        signal: controller.signal,
        ...(init.headers === undefined ? {} : { headers: init.headers }),
        ...(init.body === undefined ? {} : { body: init.body }),
      });
      if (!result.ok) throw oauthRequestError(result.error);
      const { status, ok, body } = result.value;
      if (new TextEncoder().encode(body).byteLength > maxResponseBytes) {
        throw new Error("OAuth response exceeded the size cap");
      }
      return { ok, status, body };
    } finally {
      init.signal?.removeEventListener("abort", abort);
    }
  };
};

export const platformFetch = (hosts: readonly string[]): FetchLike =>
  createOAuthFetch(
    createHttpClient({
      allowlist: createHostAllowlist(hosts),
      defaultTimeoutMs: DEFAULT_OAUTH_REQUEST_TIMEOUT_MS,
    }),
  );

const formBody = (fields: Readonly<Record<string, string>>): string =>
  new URLSearchParams(fields).toString();

export const postForm = (
  fetchLike: FetchLike,
  url: string,
  fields: Readonly<Record<string, string>>,
  signal?: CancelSignal,
): Promise<HttpResponse> =>
  fetchLike(url, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: formBody(fields),
    ...(signal === undefined ? {} : { signal }),
  });

export const parseJsonObject = (body: string): Record<string, unknown> | null => {
  try {
    const parsed: unknown = JSON.parse(body);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};
