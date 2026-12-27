import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { canonicalHost, type HostAllowlist } from "./allowlist.ts";

export interface HttpRequest {
  readonly url: string;
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}

export interface HttpResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly body: string;
  readonly retryAfter?: string;
}

export abstract class HttpClientError extends Error {
  abstract readonly kind: "blocked" | "timeout" | "cancelled" | "request-failed";
}

export class BlockedHostError extends HttpClientError {
  override readonly kind = "blocked" as const;
  readonly host: string;

  constructor(host: string) {
    super("Outbound request to a host outside the allow-list was blocked");
    this.name = "BlockedHostError";
    this.host = host;
  }
}

export class RequestTimeoutError extends HttpClientError {
  override readonly kind = "timeout" as const;

  constructor() {
    super("Outbound request timed out");
    this.name = "RequestTimeoutError";
  }
}

export class RequestCancelledError extends HttpClientError {
  override readonly kind = "cancelled" as const;

  constructor() {
    super("Outbound request was cancelled");
    this.name = "RequestCancelledError";
  }
}

const BEFORE_SENDING = new Set(["connect", "getaddrinfo"]);

function neverConnected(error: unknown): boolean {
  if (error instanceof AggregateError)
    return error.errors.length > 0 && error.errors.every(neverConnected);
  if (!(error instanceof Error)) return false;
  const { code, syscall = "" } = error as Error & { code?: string; syscall?: string };
  return (
    code === "UND_ERR_CONNECT_TIMEOUT" || BEFORE_SENDING.has(syscall) || neverConnected(error.cause)
  );
}

export class RequestFailedError extends HttpClientError {
  override readonly kind = "request-failed" as const;
  /** True when no connection was made, so nothing was sent. */
  readonly unsent: boolean;

  constructor(message = "Outbound request failed", cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "RequestFailedError";
    this.unsent = neverConnected(cause);
  }
}

export interface FetchInit {
  readonly signal: AbortSignal;
  readonly redirect: "error";
  readonly method?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: string;
}

export interface FetchResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers?: { get(name: string): string | null };
  text(): Promise<string>;
}

export type Fetch = (url: string, init: FetchInit) => Promise<FetchResponse>;

export interface HttpClient {
  request(request: HttpRequest): Promise<Result<HttpResponse, HttpClientError>>;
}

export const createHttpClient = (options: {
  readonly allowlist: HostAllowlist;
  readonly fetch?: Fetch;
  readonly logger?: Logger;
  readonly defaultTimeoutMs?: number;
}): HttpClient => {
  const transport = options.fetch ?? globalThis.fetch;
  const defaultTimeoutMs = options.defaultTimeoutMs ?? 10_000;

  return {
    async request(request) {
      let url: URL;
      try {
        url = new URL(request.url);
      } catch {
        return err(new RequestFailedError("Malformed request URL"));
      }

      const host = canonicalHost(url.hostname);
      if (!options.allowlist.allows(url)) {
        options.logger?.warn(`Outbound request blocked: ${host}`);
        return err(new BlockedHostError(host));
      }
      if (url.protocol !== "https:") {
        options.logger?.warn(`Outbound request refused: ${host}`);
        return err(new RequestFailedError("Only HTTPS requests are allowed"));
      }
      if (url.username !== "" || url.password !== "") {
        options.logger?.warn(`Outbound request refused: ${host}`);
        return err(new RequestFailedError("URL credentials are not allowed"));
      }
      if (request.signal?.aborted === true) return err(new RequestCancelledError());

      const controller = new AbortController();
      const onAbort = () => controller.abort();
      request.signal?.addEventListener("abort", onAbort, { once: true });
      let timedOut = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const deadline = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          const reason = new RequestTimeoutError();
          controller.abort(reason);
          reject(reason);
        }, request.timeoutMs ?? defaultTimeoutMs);
      });

      try {
        const response = await Promise.race([
          (async () => {
            const result = await transport(url.href, {
              redirect: "error",
              signal: controller.signal,
              ...(request.method === undefined ? {} : { method: request.method }),
              ...(request.headers === undefined ? {} : { headers: request.headers }),
              ...(request.body === undefined ? {} : { body: request.body }),
            });
            if (result.status >= 300 && result.status < 400)
              throw new RequestFailedError("Redirects are not followed");
            const retryAfter = result.headers?.get("retry-after") ?? undefined;
            return {
              status: result.status,
              ok: result.ok,
              body: await result.text(),
              ...(retryAfter === undefined ? {} : { retryAfter }),
            };
          })(),
          deadline,
        ]);
        return ok(response);
      } catch (error) {
        if (timedOut || error instanceof RequestTimeoutError) return err(new RequestTimeoutError());
        if (controller.signal.aborted) return err(new RequestCancelledError());
        if (error instanceof RequestFailedError) return err(error);
        return err(new RequestFailedError("Outbound request failed", error));
      } finally {
        if (timer !== undefined) clearTimeout(timer);
        request.signal?.removeEventListener("abort", onAbort);
      }
    },
  };
};
