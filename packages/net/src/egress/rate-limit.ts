import type { Clock } from "@pochimail/kernel/clock";
import type { CancelSignal } from "@pochimail/kernel/common";
import { RateLimited } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import { createLimiter, type Limiter } from "@pochimail/kernel/limiter";
import { err, type Result } from "@pochimail/kernel/result";
import { DEFAULT_RETRY_POLICY, type RetryPolicy, retryDelayMs } from "@pochimail/pipeline/retry";
import {
  type HttpClient,
  type HttpClientError,
  type HttpRequest,
  type HttpResponse,
  RequestCancelledError,
  RequestFailedError,
} from "./http-client.ts";

/** No window of time passes more than `capacity` plus what it refills. */
interface BucketConfig {
  readonly capacity: number;
  readonly refillPerMinute: number;
  /** Requests of one account in flight at a time, where the provider caps them. */
  readonly atOnce?: number;
}

export type Sleep = (ms: number, signal?: CancelSignal) => Promise<boolean>;

export const systemSleep: Sleep = (ms, signal) =>
  new Promise<boolean>((resolve) => {
    if (signal?.aborted === true) return resolve(false);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });

export type RateLimitEvent =
  | { readonly type: "RateLimited"; readonly accountId: AccountId; readonly resumeAt: number }
  | { readonly type: "SyncResumed" };

export interface RateLimitedRequest extends HttpRequest {
  readonly account: { readonly id: AccountId };
  readonly cost?: number;
  readonly idempotent?: boolean;
}

export interface RateLimitedClient {
  /** The units a minute each account is paced to. */
  readonly perMinute: number;
  request(
    request: RateLimitedRequest,
  ): Promise<Result<HttpResponse, HttpClientError | RateLimited>>;
}

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE"]);
const THROTTLE_STATUSES = new Set([429, 503]);
const THROTTLE_REASONS = /rateLimitExceeded|userRateLimitExceeded|quotaExceeded|dailyLimitExceeded/;
const SERVER_ERROR_STATUSES = new Set([500, 502, 504]);
const TRANSIENT_ATTEMPTS = 3;

const isTransient = (result: Result<HttpResponse, HttpClientError>): boolean => {
  if (result.ok) return SERVER_ERROR_STATUSES.has(result.value.status);
  if (result.error instanceof RequestFailedError) return !result.error.unsent;
  return result.error.kind === "timeout";
};
const isThrottle = (response: HttpResponse): boolean =>
  THROTTLE_STATUSES.has(response.status) ||
  (response.status === 403 && THROTTLE_REASONS.test(response.body));

export const MAX_RETRY_AFTER_MS = 3_600_000;

const IMF_FIXDATE = /^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/;

const parseRetryAfterMs = (value: string | undefined, nowMs: number): number | undefined => {
  if (value === undefined) return undefined;
  const text = value.trim();
  let ms: number;
  if (/^\d+$/.test(text)) ms = Number(text) * 1000;
  else if (IMF_FIXDATE.test(text)) ms = Date.parse(text) - nowMs;
  else return undefined;
  if (Number.isNaN(ms) || ms <= 0) return undefined;
  return Math.min(ms, MAX_RETRY_AFTER_MS);
};

interface AccountState {
  tokens: number;
  updatedAt: number;
  cooldownUntil: number;
  announced: boolean;
  readonly slots: Limiter | undefined;
}

export const createRateLimitedClient = (options: {
  readonly inner: HttpClient;
  readonly clock: Clock;
  readonly random: () => number;
  readonly sleep: Sleep;
  readonly onEvent?: (event: RateLimitEvent) => void;
  /** What each account may spend; one client serves one provider. */
  readonly quota: BucketConfig;
  readonly retry?: RetryPolicy;
  readonly maxBucketWaitMs?: number;
}): RateLimitedClient => {
  const policy = options.retry ?? DEFAULT_RETRY_POLICY;
  const maxBucketWaitMs = options.maxBucketWaitMs ?? 60_000;
  const bucket = options.quota;
  const states = new Map<AccountId, AccountState>();
  const now = () => options.clock.now().getTime();

  const stateOf = (id: AccountId): AccountState => {
    let state = states.get(id);
    if (state === undefined) {
      state = {
        tokens: bucket.capacity,
        updatedAt: now(),
        cooldownUntil: 0,
        announced: false,
        slots: bucket.atOnce === undefined ? undefined : createLimiter(bucket.atOnce),
      };
      states.set(id, state);
    }
    return state;
  };

  const limited = (
    state: AccountState,
    account: RateLimitedRequest["account"],
    retryAfterMs: number,
  ) => {
    const resumeAt = now() + retryAfterMs;
    state.cooldownUntil = Math.max(state.cooldownUntil, resumeAt);
    state.announced = true;
    options.onEvent?.({
      type: "RateLimited",
      accountId: account.id,
      resumeAt: state.cooldownUntil,
    });
    return err(new RateLimited({ retryAfterMs }));
  };

  const send = async (state: AccountState, request: HttpRequest) => {
    if (state.slots === undefined) return options.inner.request(request);
    const signal = request.signal ?? new AbortController().signal;
    const sent = await state.slots.run(signal, () => options.inner.request(request));
    return sent.ok ? sent.value : err(new RequestCancelledError());
  };

  return {
    perMinute: bucket.refillPerMinute,
    async request(request) {
      const { account } = request;
      const state = stateOf(account.id);
      const cost = Math.min(Math.max(request.cost ?? 1, 0), bucket.capacity);
      const idempotent = request.idempotent ?? IDEMPOTENT_METHODS.has(request.method ?? "GET");
      const { account: _account, cost: _cost, idempotent: _idempotent, ...httpRequest } = request;

      for (let attempt = 1; ; attempt++) {
        if (request.signal?.aborted === true) return err(new RequestCancelledError());

        if (state.cooldownUntil > now()) {
          return err(new RateLimited({ retryAfterMs: state.cooldownUntil - now() }));
        }

        const elapsed = Math.max(0, now() - state.updatedAt);
        state.tokens = Math.min(
          bucket.capacity,
          state.tokens + (elapsed * bucket.refillPerMinute) / 60_000,
        );
        state.updatedAt = now();
        state.tokens -= cost;
        if (state.tokens < 0) {
          const waitMs = Math.ceil((-state.tokens * 60_000) / bucket.refillPerMinute);
          if (waitMs > maxBucketWaitMs) {
            state.tokens += cost;
            return limited(state, account, waitMs);
          }
          const finished = await options.sleep(waitMs, request.signal);
          if (!finished) {
            state.tokens += cost;
            return err(new RequestCancelledError());
          }
        }

        const result = await send(state, httpRequest);
        if (idempotent && attempt < TRANSIENT_ATTEMPTS && isTransient(result)) {
          const delay = retryDelayMs(attempt, policy, options.random);
          if (!(await options.sleep(delay, request.signal)))
            return err(new RequestCancelledError());
          continue;
        }
        if (!result.ok) return result;
        const response = result.value;
        if (!isThrottle(response)) {
          if (state.announced) {
            state.announced = false;
            options.onEvent?.({ type: "SyncResumed" });
          }
          return result;
        }

        const advised = parseRetryAfterMs(response.retryAfter, now());
        // A 429 or a rate-limit 403 was refused before it ran; a 503 may have run.
        const mayHaveRun = response.status === 503 && !idempotent;
        if (advised !== undefined || mayHaveRun || attempt >= policy.maxAttempts) {
          return limited(state, account, advised ?? retryDelayMs(attempt, policy, options.random));
        }
        const delay = retryDelayMs(attempt, policy, options.random);
        if (!(await options.sleep(delay, request.signal))) return err(new RequestCancelledError());
      }
    },
  };
};
