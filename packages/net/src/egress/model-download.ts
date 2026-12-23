import { err, ok, type Result } from "@pochimail/kernel/result";
import type { Logger } from "@pochimail/logger/logger";
import { canonicalHost, type HostAllowlist } from "./allowlist.ts";

export type StreamFetch = (
  url: string,
  init: {
    readonly signal: AbortSignal;
    readonly redirect: "manual";
    readonly headers: Readonly<Record<string, string>>;
  },
) => Promise<{
  readonly status: number;
  readonly headers: { get(name: string): string | null };
  readonly body: AsyncIterable<Uint8Array> | null;
}>;

export interface ModelDownloadRequest {
  readonly url: string;
  readonly rangeStart: number;
  readonly signal?: AbortSignal;
}

export interface ModelDownloadResponse {
  readonly status: number;
  readonly contentRange?: string;
  readonly retryAfter?: string;
  readonly body: AsyncIterable<Uint8Array>;
}

export type ModelDownloadError = "blocked" | "cancelled" | "unreachable";

export type ModelDownloader = (
  request: ModelDownloadRequest,
) => Promise<Result<ModelDownloadResponse, ModelDownloadError>>;

const MAX_REDIRECTS = 3;

const noBody = async function* (): AsyncGenerator<Uint8Array> {};

const allowedUrl = (url: URL, allowlist: HostAllowlist): boolean =>
  url.protocol === "https:" && url.username === "" && url.password === "" && allowlist.allows(url);

const guardBody = (
  body: AsyncIterable<Uint8Array>,
  idleMs: number,
  abort: () => void,
  release: () => void,
): AsyncIterable<Uint8Array> => ({
  [Symbol.asyncIterator]: () => {
    const iterator = body[Symbol.asyncIterator]();
    return {
      async next() {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const stalled = new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            abort();
            reject(new Error("Download stalled"));
          }, idleMs);
        });
        try {
          const next = await Promise.race([iterator.next(), stalled]);
          if (next.done === true) release();
          return next;
        } catch (error) {
          release();
          throw error;
        } finally {
          if (timer !== undefined) clearTimeout(timer);
        }
      },
      async return() {
        release();
        void Promise.resolve(iterator.return?.()).catch(() => undefined);
        return { done: true, value: undefined };
      },
    };
  },
});

export type Hop = Awaited<ReturnType<StreamFetch>>;

const discard = (body: Hop["body"]): void => {
  if (body !== null)
    void Promise.resolve(body[Symbol.asyncIterator]().return?.()).catch(() => undefined);
};

const redirectTarget = (response: Hop, from: URL): URL | undefined => {
  try {
    const location = response.headers.get("location");
    return location === null ? undefined : new URL(location, from);
  } catch {
    return undefined;
  }
};

export const follow = async (
  start: URL,
  call: (url: URL) => Promise<Hop>,
  allowlist: HostAllowlist,
  logger: Logger | undefined,
): Promise<Result<Hop, "blocked">> => {
  let url = start;
  for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
    if (!allowedUrl(url, allowlist)) {
      logger?.warn(`download blocked: ${canonicalHost(url.hostname)}`);
      return err("blocked");
    }
    const response = await call(url);
    if (response.status < 300 || response.status >= 400) return ok(response);
    discard(response.body);
    const next = redirectTarget(response, url);
    if (next === undefined) return err("blocked");
    url = next;
  }
  return err("blocked");
};

const parseUrl = (raw: string): URL | undefined => {
  try {
    return new URL(raw);
  } catch {
    return undefined;
  }
};

const linkAbort = (signal: AbortSignal | undefined) => {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  return { controller, release: () => signal?.removeEventListener("abort", onAbort) };
};

export const createModelDownloader = (options: {
  readonly allowlist: HostAllowlist;
  readonly fetch?: StreamFetch;
  readonly logger?: Logger;
  readonly idleTimeoutMs?: number;
}): ModelDownloader => {
  const transport = options.fetch ?? (globalThis.fetch as StreamFetch);
  const idleMs = options.idleTimeoutMs ?? 30_000;

  return async (request) => {
    const start = parseUrl(request.url);
    if (start === undefined) return err("blocked");
    const cancelled = () => request.signal?.aborted === true;
    if (cancelled()) return err("cancelled");
    const { controller, release } = linkAbort(request.signal);
    const headers = { range: `bytes=${request.rangeStart}-` };

    const open = async (): Promise<Result<ModelDownloadResponse, "blocked">> => {
      const followed = await follow(
        start,
        (url) => transport(url.href, { signal: controller.signal, redirect: "manual", headers }),
        options.allowlist,
        options.logger,
      );
      if (!followed.ok) return followed;
      const { status, headers: received, body } = followed.value;
      const contentRange = received.get("content-range") ?? undefined;
      const retryAfter = received.get("retry-after") ?? undefined;
      return ok({
        status,
        ...(contentRange === undefined ? {} : { contentRange }),
        ...(retryAfter === undefined ? {} : { retryAfter }),
        body: guardBody(body ?? noBody(), idleMs, () => controller.abort(), release),
      });
    };

    const result: Result<ModelDownloadResponse, ModelDownloadError> = await open().catch(() =>
      err(cancelled() ? "cancelled" : "unreachable"),
    );
    if (!result.ok) release();
    return result;
  };
};
