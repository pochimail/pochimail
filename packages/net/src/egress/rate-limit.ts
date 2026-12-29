import type { Clock } from "@pochimail/kernel/clock";
import type { CancelSignal } from "@pochimail/kernel/common";
import { RateLimited } from "@pochimail/kernel/errors";
import type { AccountId } from "@pochimail/kernel/ids";
import type { ProviderKind } from "@pochimail/kernel/provider-kind";
import { err, type Result } from "@pochimail/kernel/result";
import { DEFAULT_RETRY_POLICY, type RetryPolicy, retryDelayMs } from "@pochimail/pipeline/retry";
import {
  type HttpClient,
  type HttpClientError,
  type HttpRequest,
  type HttpResponse,
  RequestCancelledError,
} from "./http-client.ts";

export const GMAIL_QUOTA_UNITS = {
  messagesGet: 20,
  messagesList: 5,
  historyList: 2,
  messagesBatchModify: 50,
} as const;

interface BucketConfig {
  readonly capacity: number;
  readonly refillPerMinute: number;
}

const DEFAULT_BUCKETS: Readonly<Record<ProviderKind, BucketConfig>> = {
  gmail: { capacity: 6_000, refillPerMinute: 6_000 },
  graph: { capacity: 1_000, refillPerMinute: 1_000 },
  // IMAP opens its own connections; only HTTP calls are limited here.
  imap: { capacity: 1_000, refillPerMinute: 1_000 },
};

const PROVIDER_DISPLAY_NAMES: Readonly<Record<ProviderKind, string>> = {
  gmail: "Google",
  graph: "Microsoft",
  imap: "The mail server",
};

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
  | {
      readonly type: "RateLimited";
      readonly provider: string;
      readonly accountId: AccountId;
      readonly providerKind: ProviderKind;
      readonly resumeAt: number;
    }
  | { readonly type: "SyncResumed" };

export interface RateLimitedRequest extends HttpRequest {
  readonly account: { readonly id: AccountId; readonly provider: ProviderKind };
  readonly cost?: number;
  readonly idempotent?: boolean;
}

export interface RateLimitedClient {
  request(
    request: RateLimitedRequest,
  ): Promise<Result<HttpResponse, HttpClientError | RateLimited>>;
}

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE"]);
const THROTTLE_STATUSES = new Set([429, 503]);
const THROTTLE_REASONS = /rateLimitExceeded|userRateLimitExceeded/;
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
}

export const createRateLimitedClient = (options: {
  readonly inner: HttpClient;
  readonly clock: Clock;
  readonly random: () => number;
  readonly sleep: Sleep;
  readonly onEvent?: (event: RateLimitEvent) => void;
  readonly buckets?: Partial<Record<ProviderKind, BucketConfig>>;
  readonly retry?: RetryPolicy;
  readonly maxBucketWaitMs?: number;
}): RateLimitedClient => {
  const policy = options.retry ?? DEFAULT_RETRY_POLICY;
  const maxBucketWaitMs = options.maxBucketWaitMs ?? 60_000;
  const states = new Map<AccountId, AccountState>();
  const now = () => options.clock.now().getTime();

  const stateOf = (id: AccountId, bucket: BucketConfig): AccountState => {
    let state = states.get(id);
    if (state === undefined) {
      state = { tokens: bucket.capacity, updatedAt: now(), cooldownUntil: 0, announced: false };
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
      provider: PROVIDER_DISPLAY_NAMES[account.provider],
      accountId: account.id,
      providerKind: account.provider,
      resumeAt: state.cooldownUntil,
    });
    return err(new RateLimited({ retryAfterMs }));
  };

  return {
    async request(request) {
      const { account } = request;
      const bucket = {
        ...DEFAULT_BUCKETS[account.provider],
        ...options.buckets?.[account.provider],
      };
      const state = stateOf(account.id, bucket);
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

        const result = await options.inner.request(httpRequest);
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
        if (advised !== undefined || !idempotent || attempt >= policy.maxAttempts) {
          return limited(state, account, advised ?? retryDelayMs(attempt, policy, options.random));
        }
        const delay = retryDelayMs(attempt, policy, options.random);
        if (!(await options.sleep(delay, request.signal))) return err(new RequestCancelledError());
      }
    },
  };
};
